/**
 * Lettura e controllo dei dati della v2: archivio, backup e file di schede.
 *
 * Ogni funzione restituisce un oggetto nuovo, con i soli campi previsti, oppure
 * lancia una ValidationError con un messaggio in italiano che dice cosa non va e dove.
 */
import { getExercise } from "./catalog";
import { isDateKey } from "./dates";
import {
  type Appearance,
  type BodyWeightEntry,
  type CardioSet,
  type Plan,
  type PlanCategory,
  type PlanExercise,
  type RepsSet,
  type RestTimer,
  type Session,
  type SessionExercise,
  type SessionStatus,
  type SetTimer,
  type StoredPreferences,
  type TimeSet,
  defaultPlanCategory,
  limits,
  measureTypes,
  planCategories,
} from "./types";

export class ValidationError extends Error {
  override name = "ValidationError";
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

export function isNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

/** Istante leggibile (ISO 8601). */
export function isInstant(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function fail(label: string, problem: string): never {
  throw new ValidationError(`${label}: ${problem}.`);
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    fail(label, "il formato non è valido");
  }
  return value;
}

function nonEmptyString(value: unknown, label: string, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    fail(label, `${field} mancante`);
  }
  return value;
}

/** `invalid` è la frase già concordata, per esempio "durata non valida". */
function integer(value: unknown, label: string, invalid: string, min: number, max: number): number {
  if (!isIntegerInRange(value, min, max)) {
    fail(label, `${invalid}, deve essere un numero intero tra ${min} e ${max}`);
  }
  return value;
}

function decimal(value: unknown, label: string, invalid: string, min: number, max: number): number {
  if (!isNumberInRange(value, min, max)) {
    fail(label, `${invalid}, deve essere un numero tra ${min} e ${max}`);
  }
  return value;
}

function optionalText(value: unknown, label: string, field: string, maxLength: number): string {
  if (value === undefined) {
    return "";
  }
  if (typeof value !== "string" || value.length > maxLength) {
    fail(label, `${field} non valida, al massimo ${maxLength} caratteri`);
  }
  return value;
}

function nullableInstant(value: unknown, label: string, field: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isInstant(value)) {
    fail(label, `${field} non è una data valida`);
  }
  return value;
}

function nullableTimestamp(value: unknown, label: string, invalid: string): number | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(label, invalid);
  }
  return value;
}

function category(value: unknown, label: string): PlanCategory {
  if (value === undefined) {
    return defaultPlanCategory;
  }
  if (!planCategories.includes(value as PlanCategory)) {
    fail(label, `categoria «${String(value)}» non valida (valori ammessi: ${planCategories.join(", ")})`);
  }
  return value as PlanCategory;
}

// --- Schede ---------------------------------------------------------------

/**
 * Esercizio di una scheda. Il tipo di misura viene dal catalogo; se il dato lo
 * riporta (come nell'archivio) deve coincidere.
 */
export function parsePlanExercise(value: unknown, label: string): PlanExercise {
  const data = record(value, label);
  const id = nonEmptyString(data.id, label, "id");
  const exerciseId = nonEmptyString(data.exerciseId, label, "exerciseId");
  const exercise = getExercise(exerciseId);
  if (!exercise) {
    fail(label, `l'esercizio «${exerciseId}» non esiste nel catalogo`);
  }
  const where = `${label} (${exercise.name})`;
  if (data.measure !== undefined && data.measure !== exercise.measure) {
    fail(where, `il tipo di misura deve essere «${exercise.measure}»`);
  }
  const sets = integer(data.sets, where, "numero di serie non valido", limits.sets.min, limits.sets.max);
  const restSeconds = integer(
    data.restSeconds,
    where, "recupero non valido",
    limits.restSeconds.min,
    limits.restSeconds.max,
  );

  switch (exercise.measure) {
    case "reps":
      return {
        id,
        exerciseId,
        measure: "reps",
        sets,
        reps: integer(data.reps, where, "numero di ripetizioni non valido", limits.reps.min, limits.reps.max),
        weightKg: decimal(data.weightKg, where, "carico non valido", limits.weightKg.min, limits.weightKg.max),
        restSeconds,
      };
    case "time":
      return {
        id,
        exerciseId,
        measure: "time",
        sets,
        durationSeconds: integer(
          data.durationSeconds,
          where, "durata in secondi non valida",
          limits.planDuration.time.min,
          limits.planDuration.time.max,
        ),
        weightKg:
          data.weightKg === undefined
            ? 0
            : decimal(data.weightKg, where, "carico non valido", limits.weightKg.min, limits.weightKg.max),
        restSeconds,
      };
    case "cardio":
      return {
        id,
        exerciseId,
        measure: "cardio",
        sets,
        durationSeconds: integer(
          data.durationSeconds,
          where, "durata in secondi non valida",
          limits.planDuration.cardio.min,
          limits.planDuration.cardio.max,
        ),
        restSeconds,
      };
  }
}

export function parsePlan(value: unknown, fallbackLabel: string): Plan {
  const data = record(value, fallbackLabel);
  const label =
    typeof data.name === "string" && data.name.trim().length > 0
      ? `Scheda «${data.name.trim()}»`
      : fallbackLabel;
  const id = nonEmptyString(data.id, label, "id");
  if (typeof data.name !== "string" || data.name.trim().length === 0) {
    fail(label, "il nome è obbligatorio");
  }
  if (data.name.length > limits.planName) {
    fail(label, `il nome supera i ${limits.planName} caratteri`);
  }
  const description = optionalText(data.description, label, "descrizione", limits.planDescription);
  if (!Array.isArray(data.exercises) || data.exercises.length === 0) {
    fail(label, "serve almeno un esercizio");
  }
  const exercises = data.exercises.map((item, index) =>
    parsePlanExercise(item, `${label}, esercizio ${index + 1}`),
  );
  const entryIds = new Set(exercises.map((item) => item.id));
  if (entryIds.size !== exercises.length) {
    fail(label, "due esercizi hanno lo stesso id");
  }
  return {
    id,
    name: data.name,
    description,
    category: category(data.category, label),
    exercises,
  };
}

/** Elenco di schede con id tutti diversi. */
export function parsePlanList(value: unknown, label = "Schede"): Plan[] {
  if (!Array.isArray(value)) {
    fail(label, "il formato non è valido");
  }
  const plans = value.map((item, index) => parsePlan(item, `Scheda ${index + 1}`));
  assertUniqueIds(plans, label, "due schede hanno lo stesso id");
  return plans;
}

function assertUniqueIds(items: readonly { id: string }[], label: string, problem: string): void {
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    fail(label, problem);
  }
}

// --- Sessioni -------------------------------------------------------------

const sessionStatuses: readonly SessionStatus[] = ["running", "paused", "completed", "partial"];

export function isConcludedStatus(status: SessionStatus): boolean {
  return status === "completed" || status === "partial";
}

function parseRepsSet(data: Record<string, unknown>, label: string, number: number, completedAt: string | null): RepsSet {
  return {
    number,
    reps: integer(data.reps, label, "ripetizioni non valide", limits.reps.min, limits.reps.max),
    weightKg: decimal(data.weightKg, label, "carico non valido", limits.weightKg.min, limits.weightKg.max),
    rir:
      data.rir === undefined || data.rir === null
        ? null
        : integer(data.rir, label, "RIR non valido", limits.rir.min, limits.rir.max),
    completedAt,
  };
}

function parseTimeSet(data: Record<string, unknown>, label: string, number: number, completedAt: string | null): TimeSet {
  return {
    number,
    durationSeconds: integer(
      data.durationSeconds,
      label, "durata non valida",
      limits.setDuration.time.min,
      limits.setDuration.time.max,
    ),
    weightKg:
      data.weightKg === undefined
        ? 0
        : decimal(data.weightKg, label, "carico non valido", limits.weightKg.min, limits.weightKg.max),
    completedAt,
  };
}

function parseCardioSet(data: Record<string, unknown>, label: string, number: number, completedAt: string | null): CardioSet {
  return {
    number,
    durationSeconds: integer(
      data.durationSeconds,
      label, "durata non valida",
      limits.setDuration.cardio.min,
      limits.setDuration.cardio.max,
    ),
    distanceKm:
      data.distanceKm === undefined || data.distanceKm === null
        ? null
        : decimal(data.distanceKm, label, "distanza non valida", limits.distanceKm.min, limits.distanceKm.max),
    completedAt,
  };
}

function parseSessionExercise(value: unknown, label: string): SessionExercise {
  const data = record(value, label);
  const measure = data.measure;
  if (!measureTypes.includes(measure as never)) {
    fail(label, "tipo di misura non valido");
  }
  const base = {
    id: nonEmptyString(data.id, label, "id"),
    exerciseId: nonEmptyString(data.exerciseId, label, "exerciseId"),
    exerciseName: nonEmptyString(data.exerciseName, label, "nome dell'esercizio"),
    group: typeof data.group === "string" ? data.group : "",
    setsTarget: integer(data.setsTarget, label, "serie previste non valide", limits.sets.min, limits.sets.max),
    restSeconds: integer(
      data.restSeconds,
      label, "recupero non valido",
      limits.restSeconds.min,
      limits.restSeconds.max,
    ),
    skipped: data.skipped === undefined ? false : data.skipped === true,
    note: optionalText(data.note, label, "nota", limits.exerciseNote),
  };
  if (data.skipped !== undefined && typeof data.skipped !== "boolean") {
    fail(label, "il campo saltato non è valido");
  }
  if (!Array.isArray(data.sets) || data.sets.length < 1 || data.sets.length > limits.sets.max) {
    fail(label, `servono da 1 a ${limits.sets.max} serie`);
  }
  const rawSets = data.sets.map((item, index) => {
    const setLabel = `${label}, serie ${index + 1}`;
    const set = record(item, setLabel);
    return {
      set,
      setLabel,
      number: integer(set.number, setLabel, "numero non valido", 1, 1000),
      completedAt: nullableInstant(set.completedAt, setLabel, "completamento"),
    };
  });

  switch (measure as SessionExercise["measure"]) {
    case "reps":
      return {
        ...base,
        measure: "reps",
        repsTarget: integer(data.repsTarget, label, "ripetizioni previste non valide", limits.reps.min, limits.reps.max),
        weightTargetKg: decimal(data.weightTargetKg, label, "carico previsto non valido", limits.weightKg.min, limits.weightKg.max),
        sets: rawSets.map(({ set, setLabel, number, completedAt }) =>
          parseRepsSet(set, setLabel, number, completedAt),
        ),
      };
    case "time":
      return {
        ...base,
        measure: "time",
        durationTargetSeconds: integer(
          data.durationTargetSeconds,
          label, "durata prevista non valida",
          limits.setDuration.time.min,
          limits.setDuration.time.max,
        ),
        weightTargetKg:
          data.weightTargetKg === undefined
            ? 0
            : decimal(data.weightTargetKg, label, "carico previsto non valido", limits.weightKg.min, limits.weightKg.max),
        sets: rawSets.map(({ set, setLabel, number, completedAt }) =>
          parseTimeSet(set, setLabel, number, completedAt),
        ),
      };
    case "cardio":
      return {
        ...base,
        measure: "cardio",
        durationTargetSeconds: integer(
          data.durationTargetSeconds,
          label, "durata prevista non valida",
          limits.setDuration.cardio.min,
          limits.setDuration.cardio.max,
        ),
        sets: rawSets.map(({ set, setLabel, number, completedAt }) =>
          parseCardioSet(set, setLabel, number, completedAt),
        ),
      };
  }
}

function parseRestTimer(value: unknown, label: string): RestTimer | null {
  if (value === undefined || value === null) {
    return null;
  }
  const where = `${label}, recupero in corso`;
  const data = record(value, where);
  const remaining = data.remainingSeconds;
  if (remaining !== undefined && remaining !== null && !isNumberInRange(remaining, 0, Number.MAX_SAFE_INTEGER)) {
    fail(where, "secondi rimanenti non validi");
  }
  if (data.completed !== undefined && typeof data.completed !== "boolean") {
    fail(where, "stato non valido");
  }
  return {
    durationSeconds: integer(data.durationSeconds, where, "durata non valida", 1, Number.MAX_SAFE_INTEGER),
    endsAt: nullableTimestamp(data.endsAt, where, "fine prevista non valida"),
    remainingSeconds: (remaining as number | null | undefined) ?? null,
    completed: data.completed === true,
  };
}

function parseSetTimer(value: unknown, label: string, exercises: readonly SessionExercise[]): SetTimer | null {
  if (value === undefined || value === null) {
    return null;
  }
  const where = `${label}, timer della serie`;
  const data = record(value, where);
  const entryId = nonEmptyString(data.entryId, where, "esercizio");
  const exercise = exercises.find((item) => item.id === entryId);
  if (!exercise || exercise.measure === "reps") {
    fail(where, "l'esercizio non esiste o non è a durata");
  }
  const elapsedMs = data.elapsedMs;
  if (!isNumberInRange(elapsedMs, 0, Number.MAX_SAFE_INTEGER)) {
    fail(where, "tempo trascorso non valido");
  }
  return {
    entryId,
    setIndex: integer(data.setIndex, where, "serie non valida", 0, exercise.sets.length - 1),
    targetSeconds: integer(data.targetSeconds, where, "durata prevista non valida", 1, limits.setDuration.cardio.max),
    elapsedMs,
    runningSince: nullableTimestamp(data.runningSince, where, "ripresa non valida"),
  };
}

export function parseSession(value: unknown, fallbackLabel: string): Session {
  const data = record(value, fallbackLabel);
  const label = fallbackLabel;
  const status = data.status as SessionStatus;
  if (!sessionStatuses.includes(status)) {
    fail(label, "stato non valido");
  }
  const concluded = isConcludedStatus(status);
  if (!Array.isArray(data.exercises) || (concluded && data.exercises.length === 0)) {
    fail(label, "elenco degli esercizi non valido");
  }
  const exercises = data.exercises.map((item, index) =>
    parseSessionExercise(item, `${label}, esercizio ${index + 1}`),
  );
  assertUniqueIds(exercises, label, "due esercizi hanno lo stesso id");

  if (data.planId !== undefined && data.planId !== null && (typeof data.planId !== "string" || data.planId.length === 0)) {
    fail(label, "scheda di origine non valida");
  }
  if (!isInstant(data.startedAt)) {
    fail(label, "data di inizio non valida");
  }
  if (typeof data.elapsedSeconds !== "number" || !Number.isFinite(data.elapsedSeconds) || data.elapsedSeconds < 0) {
    fail(label, "tempo trascorso non valido");
  }
  let completionPercent: number | null = null;
  if (concluded) {
    completionPercent = integer(data.completionPercent, label, "percentuale di completamento non valida", 0, 100);
  }

  return {
    id: nonEmptyString(data.id, label, "id"),
    planId: typeof data.planId === "string" ? data.planId : null,
    planName: nonEmptyString(data.planName, label, "nome"),
    planCategory: category(data.planCategory, label),
    startedAt: data.startedAt,
    endedAt: nullableInstant(data.endedAt, label, "data di fine"),
    elapsedSeconds: data.elapsedSeconds,
    runningSince: nullableTimestamp(data.runningSince, label, "ultima ripresa non valida"),
    pausedAt: nullableInstant(data.pausedAt, label, "inizio della pausa"),
    status,
    selectedExerciseIndex: integer(
      data.selectedExerciseIndex,
      label, "esercizio selezionato non valido",
      0,
      Math.max(0, exercises.length - 1),
    ),
    restTimer: parseRestTimer(data.restTimer, label),
    setTimer: parseSetTimer(data.setTimer, label, exercises),
    note: optionalText(data.note, label, "nota", limits.sessionNote),
    exercises,
    completionPercent,
  };
}

/** Sessioni concluse, con id tutti diversi. */
export function parseSessionList(value: unknown, label = "Storico"): Session[] {
  if (!Array.isArray(value)) {
    fail(label, "il formato non è valido");
  }
  const sessions = value.map((item, index) => parseSession(item, `Sessione ${index + 1}`));
  sessions.forEach((session, index) => {
    if (!isConcludedStatus(session.status)) {
      fail(`Sessione ${index + 1}`, "lo storico contiene solo sessioni concluse");
    }
  });
  assertUniqueIds(sessions, label, "due sessioni hanno lo stesso id");
  return sessions;
}

export function parseActiveSession(value: unknown, label = "Allenamento in corso"): Session | null {
  if (value === undefined || value === null) {
    return null;
  }
  const session = parseSession(value, label);
  if (isConcludedStatus(session.status)) {
    fail(label, "l'allenamento risulta già concluso");
  }
  return session;
}

// --- Peso corporeo, creatina, preferenze ----------------------------------

export function parseBodyWeightEntry(value: unknown, label: string): BodyWeightEntry {
  const data = record(value, label);
  if (!isInstant(data.measuredAt)) {
    fail(label, "data della misura non valida");
  }
  const weightKg = data.weightKg;
  if (typeof weightKg !== "number" || !Number.isFinite(weightKg) || weightKg <= 0 || weightKg > limits.bodyWeightKg.max) {
    fail(label, `peso non valido, deve essere tra 0 e ${limits.bodyWeightKg.max} kg`);
  }
  return { id: nonEmptyString(data.id, label, "id"), measuredAt: data.measuredAt, weightKg };
}

export function parseBodyWeightList(value: unknown, label = "Peso corporeo"): BodyWeightEntry[] {
  if (!Array.isArray(value)) {
    fail(label, "il formato non è valido");
  }
  const entries = value.map((item, index) => parseBodyWeightEntry(item, `Misura ${index + 1}`));
  assertUniqueIds(entries, label, "due misure hanno lo stesso id");
  return entries;
}

/** Giorni di calendario della creatina, in ordine e senza doppioni. */
export function parseCreatineDates(value: unknown, label = "Creatina"): string[] {
  if (!Array.isArray(value)) {
    fail(label, "il formato non è valido");
  }
  for (const date of value) {
    if (!isDateKey(date)) {
      fail(label, `il giorno «${String(date)}» non è valido`);
    }
  }
  const dates = value as string[];
  if (new Set(dates).size !== dates.length) {
    fail(label, "ci sono giorni ripetuti");
  }
  return [...dates].sort();
}

const appearances: readonly Appearance[] = ["light", "dark", "system"];

export function parseStoredPreferences(value: unknown, label = "Preferenze"): StoredPreferences {
  if (value === undefined || value === null) {
    return {};
  }
  const data = record(value, label);
  const result: StoredPreferences = {};
  if (data.appearance !== undefined) {
    if (!appearances.includes(data.appearance as Appearance)) {
      fail(label, "aspetto non valido");
    }
    result.appearance = data.appearance as Appearance;
  }
  if (data.weeklyGoal !== undefined) {
    result.weeklyGoal = integer(
      data.weeklyGoal,
      label, "obiettivo settimanale non valido",
      limits.weeklyGoal.min,
      limits.weeklyGoal.max,
    );
  }
  if (data.restDays !== undefined) {
    result.restDays = parseRestDays(data.restDays, label);
  }
  if (data.restAlert !== undefined) {
    if (typeof data.restAlert !== "boolean") {
      fail(label, "avviso di fine recupero non valido");
    }
    result.restAlert = data.restAlert;
  }
  if (data.keepScreenOn !== undefined) {
    if (typeof data.keepScreenOn !== "boolean") {
      fail(label, "impostazione dello schermo acceso non valida");
    }
    result.keepScreenOn = data.keepScreenOn;
  }
  if (data.lastBackupAt !== undefined) {
    result.lastBackupAt = nullableInstant(data.lastBackupAt, label, "data dell'ultimo backup");
  }
  return result;
}

/** Giorni di riposo: numeri di Date.getDay(), senza doppioni, in ordine. */
export function parseRestDays(value: unknown, label: string): number[] {
  if (
    !Array.isArray(value) ||
    !value.every((day) => isIntegerInRange(day, 0, 6)) ||
    new Set(value).size !== value.length
  ) {
    fail(label, "giorni di riposo non validi");
  }
  return [...(value as number[])].sort((first, second) => first - second);
}
