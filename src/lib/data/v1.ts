/**
 * Dati della v1: lettura e conversione nel modello v2 (specifica §8.4–§8.6).
 *
 * I controlli seguono le regole della v1, con qualche tolleranza dove la v1 stessa
 * le aveva (schede col vecchio formato "ripetizioni min–max", campi facoltativi).
 * Ogni oggetto convertito viene poi ricontrollato con le regole della v2.
 */
import { getExercise, startingWeightKg } from "../domain/catalog";
import {
  ValidationError,
  isInstant,
  isIntegerInRange,
  isNumberInRange,
  isRecord,
  parseActiveSession,
  parseBodyWeightList,
  parseCreatineDates,
  parsePlan,
  parseRestDays,
  parseSession,
} from "../domain/validation";
import {
  type Appearance,
  type BodyWeightEntry,
  type Plan,
  type PlanCategory,
  type Session,
  type StoredPreferences,
  defaultPlanCategory,
  limits,
  planCategories,
} from "../domain/types";
import { sortSessions } from "./merge";

/** Le categorie della v2 hanno gli stessi identificativi delle icone della v1. */
function categoryFromIcon(iconId: unknown): PlanCategory {
  return planCategories.includes(iconId as PlanCategory) ? (iconId as PlanCategory) : defaultPlanCategory;
}

function fail(label: string, problem: string): never {
  throw new ValidationError(`${label}: ${problem}.`);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Conta le voci convertite da ripetizioni a durata (§8.6). */
interface Counter {
  converted: number;
}

// --- Schede ---------------------------------------------------------------

function convertPlanExercise(value: unknown, label: string, counter: Counter): Record<string, unknown> {
  if (!isRecord(value)) {
    fail(label, "il formato non è valido");
  }
  const exerciseId = value.exerciseId;
  const exercise = typeof exerciseId === "string" ? getExercise(exerciseId) : undefined;
  if (!exercise) {
    fail(label, `l'esercizio «${String(exerciseId)}» non esiste nel catalogo`);
  }
  const where = `${label} (${exercise.name})`;

  // Formato attuale della v1 (ripetizioni e carico) oppure quello più vecchio (minimo e massimo).
  let reps: unknown = value.reps;
  let weightKg: unknown = value.weightKg;
  if (reps === undefined && value.repsMin !== undefined) {
    reps = value.repsMin;
    weightKg = startingWeightKg(exercise);
  }
  if (!isIntegerInRange(reps, limits.reps.min, limits.reps.max)) {
    fail(where, `numero di ripetizioni non valido, deve essere un numero intero tra ${limits.reps.min} e ${limits.reps.max}`);
  }
  if (!isNumberInRange(weightKg, limits.weightKg.min, limits.weightKg.max)) {
    fail(where, `carico non valido, deve essere un numero tra ${limits.weightKg.min} e ${limits.weightKg.max}`);
  }

  const base = { id: value.id, exerciseId, sets: value.sets, restSeconds: value.restSeconds };
  switch (exercise.measure) {
    case "reps":
      return { ...base, reps, weightKg };
    case "time":
      // Plank: le "ripetizioni" erano secondi.
      counter.converted += 1;
      return {
        ...base,
        durationSeconds: clamp(reps, limits.planDuration.time.min, limits.planDuration.time.max),
        weightKg,
      };
    case "cardio":
      // Tapis roulant: le "ripetizioni" erano minuti; il carico si scarta.
      counter.converted += 1;
      return {
        ...base,
        durationSeconds: clamp(reps * 60, limits.planDuration.cardio.min, limits.planDuration.cardio.max),
      };
  }
}

function convertPlan(value: unknown, fallbackLabel: string, counter: Counter): Plan {
  if (!isRecord(value)) {
    fail(fallbackLabel, "il formato non è valido");
  }
  const label =
    typeof value.name === "string" && value.name.trim().length > 0 ? `Scheda «${value.name.trim()}»` : fallbackLabel;
  if (!Array.isArray(value.exercises)) {
    fail(label, "serve almeno un esercizio");
  }
  return parsePlan(
    {
      id: value.id,
      name: value.name,
      description: value.description ?? "",
      category: categoryFromIcon(value.iconId),
      exercises: value.exercises.map((item, index) =>
        convertPlanExercise(item, `${label}, esercizio ${index + 1}`, counter),
      ),
    },
    fallbackLabel,
  );
}

export function convertV1Plans(value: unknown, counter: Counter): Plan[] {
  if (!Array.isArray(value)) {
    fail("Schede", "il formato non è valido");
  }
  const plans = value.map((item, index) => convertPlan(item, `Scheda ${index + 1}`, counter));
  if (new Set(plans.map((plan) => plan.id)).size !== plans.length) {
    fail("Schede", "due schede hanno lo stesso id");
  }
  return plans;
}

// --- Sessioni -------------------------------------------------------------

interface V1Set {
  number: number;
  reps: number;
  weightKg: number;
  rir: number | null;
  completedAt: string | null;
}

function readV1Set(value: unknown, label: string): V1Set {
  if (!isRecord(value)) {
    fail(label, "il formato non è valido");
  }
  if (!isIntegerInRange(value.number, 1, 1000)) {
    fail(label, "numero non valido");
  }
  if (!isIntegerInRange(value.reps, limits.reps.min, limits.reps.max)) {
    fail(label, "ripetizioni non valide");
  }
  if (!isNumberInRange(value.weightKg, limits.weightKg.min, limits.weightKg.max)) {
    fail(label, "carico non valido");
  }
  const rir = value.rir ?? null;
  if (rir !== null && !isIntegerInRange(rir, limits.rir.min, limits.rir.max)) {
    fail(label, "RIR non valido");
  }
  const completedAt = value.completedAt ?? null;
  if (completedAt !== null && typeof completedAt !== "string") {
    fail(label, "completamento non valido");
  }
  return {
    number: value.number,
    reps: value.reps,
    weightKg: value.weightKg,
    rir: rir as number | null,
    // La v1 scriveva solo date ISO; una stringa illeggibile vale come "non completata".
    completedAt: completedAt !== null && isInstant(completedAt) ? completedAt : null,
  };
}

/** Percentuale della v1: Σ min(ripetizioni, obiettivo) ÷ Σ (serie × ripetizioni obiettivo). */
export function legacyCompletionPercent(
  exercises: readonly { setsTarget: number; repsTarget: number; sets: readonly V1Set[] }[],
): number {
  let planned = 0;
  let credited = 0;
  for (const exercise of exercises) {
    planned += exercise.setsTarget * exercise.repsTarget;
    for (const set of exercise.sets) {
      if (set.completedAt !== null) {
        credited += Math.min(set.reps, exercise.repsTarget);
      }
    }
  }
  return planned === 0 ? 0 : Math.round((credited / planned) * 100);
}

function convertSession(value: unknown, label: string, counter: Counter, inHistory: boolean): Session {
  if (!isRecord(value)) {
    fail(label, "il formato non è valido");
  }
  const status = value.status;
  if (status !== "running" && status !== "paused" && status !== "completed" && status !== "partial") {
    fail(label, "stato non valido");
  }
  if (!Array.isArray(value.exercises) || value.exercises.length === 0) {
    fail(label, "elenco degli esercizi non valido");
  }

  const v1Exercises = value.exercises.map((item, index) => {
    const where = `${label}, esercizio ${index + 1}`;
    if (!isRecord(item)) {
      fail(where, "il formato non è valido");
    }
    if (typeof item.exerciseId !== "string" || typeof item.exerciseName !== "string") {
      fail(where, "esercizio non valido");
    }
    if (!isIntegerInRange(item.setsTarget, 1, limits.sets.max)) {
      fail(where, "serie previste non valide");
    }
    if (!Array.isArray(item.sets) || item.sets.length < 1 || item.sets.length > limits.sets.max) {
      fail(where, "elenco delle serie non valido");
    }
    const sets = item.sets.map((set, setIndex) => readV1Set(set, `${where}, serie ${setIndex + 1}`));
    const first = sets[0] as V1Set;
    return {
      exerciseId: item.exerciseId,
      exerciseName: item.exerciseName,
      group: typeof item.group === "string" ? item.group : (getExercise(item.exerciseId)?.group ?? ""),
      setsTarget: item.setsTarget,
      repsTarget: isIntegerInRange(item.repsTarget, limits.reps.min, limits.reps.max) ? item.repsTarget : first.reps,
      weightTargetKg: isNumberInRange(item.weightTargetKg, limits.weightKg.min, limits.weightKg.max)
        ? item.weightTargetKg
        : first.weightKg,
      restSeconds: isIntegerInRange(item.restSeconds, limits.restSeconds.min, limits.restSeconds.max)
        ? item.restSeconds
        : 0,
      sets,
    };
  });

  const exercises = v1Exercises.map((item, index) => {
    const base = {
      id: `v1-${index + 1}`,
      exerciseId: item.exerciseId,
      exerciseName: item.exerciseName,
      group: item.group,
      setsTarget: item.setsTarget,
      restSeconds: item.restSeconds,
      skipped: false,
      note: "",
    };
    // Un esercizio non più nel catalogo resta com'era: a ripetizioni.
    const measure = getExercise(item.exerciseId)?.measure ?? "reps";
    switch (measure) {
      case "reps":
        return { ...base, measure, repsTarget: item.repsTarget, weightTargetKg: item.weightTargetKg, sets: item.sets };
      case "time":
        counter.converted += 1;
        return {
          ...base,
          measure,
          durationTargetSeconds: item.repsTarget,
          weightTargetKg: item.weightTargetKg,
          sets: item.sets.map((set) => ({
            number: set.number,
            durationSeconds: set.reps,
            weightKg: set.weightKg,
            completedAt: set.completedAt,
          })),
        };
      case "cardio":
        counter.converted += 1;
        return {
          ...base,
          measure,
          durationTargetSeconds: item.repsTarget * 60,
          sets: item.sets.map((set) => ({
            number: set.number,
            durationSeconds: set.reps * 60,
            distanceKm: null,
            completedAt: set.completedAt,
          })),
        };
    }
  });

  // Nello storico una sessione è sempre conclusa: uno stato diverso diventa parziale.
  const finalStatus = inHistory && (status === "running" || status === "paused") ? "partial" : status;
  const concluded = finalStatus === "completed" || finalStatus === "partial";
  const storedPercent = value.completionPercent;
  const restTimer =
    !concluded && isRecord(value.restTimer)
      ? { ...value.restTimer, completed: value.restTimer.completed === true }
      : null;

  return parseSession(
    {
      id: value.id,
      planId: typeof value.planId === "string" && value.planId.length > 0 ? value.planId : null,
      planName: value.planName,
      planCategory: categoryFromIcon(value.planIconId),
      startedAt: value.startedAt,
      endedAt: typeof value.endedAt === "string" && isInstant(value.endedAt) ? value.endedAt : null,
      elapsedSeconds: value.elapsedSeconds,
      runningSince: !concluded && typeof value.runningSince === "number" ? value.runningSince : null,
      pausedAt: typeof value.pausedAt === "string" && isInstant(value.pausedAt) ? value.pausedAt : null,
      status: finalStatus,
      selectedExerciseIndex: isIntegerInRange(value.selectedExerciseIndex, 0, exercises.length - 1)
        ? value.selectedExerciseIndex
        : 0,
      restTimer,
      setTimer: null,
      note: "",
      exercises,
      completionPercent: concluded
        ? isIntegerInRange(storedPercent, 0, 100)
          ? storedPercent
          : legacyCompletionPercent(v1Exercises)
        : null,
    },
    label,
  );
}

/** Storico e allenamento attivo: `{ version: 1, activeSession, history }`. */
export function convertV1SessionState(
  value: unknown,
  counter: Counter,
): { sessions: Session[]; activeSession: Session | null } {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.history)) {
    fail("Storico", "il formato non è valido");
  }
  const sessions = value.history.map((item, index) =>
    convertSession(item, `Sessione ${index + 1}`, counter, true),
  );
  let activeSession: Session | null = null;
  if (value.activeSession !== null && value.activeSession !== undefined) {
    const active = convertSession(value.activeSession, "Allenamento in corso", counter, false);
    if (active.status === "completed" || active.status === "partial") {
      sessions.push(active);
    } else {
      activeSession = parseActiveSession(active);
    }
  }
  if (new Set(sessions.map((session) => session.id)).size !== sessions.length) {
    fail("Storico", "due sessioni hanno lo stesso id");
  }
  return { sessions: sortSessions(sessions), activeSession };
}

// --- Altri dati -----------------------------------------------------------

/** Peso corporeo: `{ version: 1, entries }`. */
export function convertV1BodyWeight(value: unknown): BodyWeightEntry[] {
  if (!isRecord(value) || value.version !== 1) {
    fail("Peso corporeo", "il formato non è valido");
  }
  return parseBodyWeightList(value.entries);
}

/** Creatina: `{ version: 1, dates }`. */
export function convertV1Creatine(value: unknown): string[] {
  if (!isRecord(value) || value.version !== 1) {
    fail("Creatina", "il formato non è valido");
  }
  return parseCreatineDates(value.dates);
}

const colorModes: readonly Appearance[] = ["dark", "light", "system"];

/**
 * Preferenze di un backup v1. Si leggono solo quelle che esistono ancora nella v2:
 * aspetto, obiettivo settimanale, avviso di fine recupero e giorni di riposo.
 */
export function convertV1BackupPreferences(value: unknown): StoredPreferences {
  if (value === undefined || value === null) {
    return {};
  }
  const label = "Preferenze";
  if (!isRecord(value) || value.version !== 1) {
    fail(label, "il formato non è valido");
  }
  const result: StoredPreferences = {};
  if (value.colorMode !== undefined) {
    if (!colorModes.includes(value.colorMode as Appearance)) {
      fail(label, "aspetto non valido");
    }
    result.appearance = value.colorMode as Appearance;
  }
  if (value.weeklyGoal !== undefined) {
    if (!isIntegerInRange(value.weeklyGoal, limits.weeklyGoal.min, limits.weeklyGoal.max)) {
      fail(label, "obiettivo settimanale non valido");
    }
    result.weeklyGoal = value.weeklyGoal;
  }
  if (value.restAlert !== undefined) {
    if (typeof value.restAlert !== "boolean") {
      fail(label, "avviso di fine recupero non valido");
    }
    result.restAlert = value.restAlert;
  }
  if (value.restDays !== undefined) {
    result.restDays = parseRestDays(value.restDays, label);
  }
  return result;
}
