/** Regole sulle schede (specifica §6.4, §7.3, §7.4, §7.11). */
import { getExercise, startingWeightKg } from "./catalog";
import { createId } from "./ids";
import { isConcluded, lastPerformance } from "./sessions";
import {
  type Plan,
  type PlanExercise,
  type Session,
  type SessionExercise,
  limits,
} from "./types";

/** Tempo di lavoro di una serie: 4 s a ripetizione, oppure la durata. */
export function workSeconds(entry: PlanExercise): number {
  return entry.measure === "reps" ? entry.reps * 4 : entry.durationSeconds;
}

/**
 * Durata stimata (§7.3): per esercizio serie × (lavoro + recupero) + 60 s;
 * il totale si arrotonda ai 5 minuti, con un minimo di 5.
 */
export function estimatePlanMinutes(plan: Pick<Plan, "exercises">): number {
  const seconds = plan.exercises.reduce(
    (total, entry) => total + entry.sets * (workSeconds(entry) + entry.restSeconds) + 60,
    0,
  );
  return Math.max(5, Math.round(seconds / 60 / 5) * 5);
}

export function countPlanSets(plan: Pick<Plan, "exercises">): number {
  return plan.exercises.reduce((total, entry) => total + entry.sets, 0);
}

/** Inizio dell'ultima sessione conclusa di ogni scheda, in millisecondi. */
export function lastSessionTimeByPlan(sessions: readonly Session[]): Map<string, number> {
  const last = new Map<string, number>();
  for (const session of sessions) {
    if (session.planId === null || !isConcluded(session)) {
      continue;
    }
    const time = Date.parse(session.startedAt);
    if (time > (last.get(session.planId) ?? Number.NEGATIVE_INFINITY)) {
      last.set(session.planId, time);
    }
  }
  return last;
}

/**
 * Schede nell'ordine del consiglio (§7.4): prima quelle mai fatte, poi dalla fatta
 * meno di recente; a parità vale l'ordine delle schede. Il primo elemento è il consiglio.
 */
export function plansBySuggestion(plans: readonly Plan[], sessions: readonly Session[]): Plan[] {
  const last = lastSessionTimeByPlan(sessions);
  return plans
    .map((plan, index) => ({ plan, index, last: last.get(plan.id) ?? Number.NEGATIVE_INFINITY }))
    .filter(({ plan }) => plan.exercises.length > 0)
    .sort((first, second) => {
      if (first.last !== second.last) {
        return first.last < second.last ? -1 : 1;
      }
      return first.index - second.index;
    })
    .map(({ plan }) => plan);
}

/** Taglia un testo senza spezzare un carattere composto da due unità UTF-16. */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  let cut = text.slice(0, maxLength);
  const lastCode = cut.charCodeAt(cut.length - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    cut = cut.slice(0, -1);
  }
  return cut;
}

const copySuffix = " (copia)";

/** Nome della copia: nome seguito da " (copia)", sempre entro 60 caratteri. */
export function copyName(name: string): string {
  return `${truncateText(name, limits.planName - copySuffix.length).trimEnd()}${copySuffix}`;
}

/** Copia di una scheda con nuovi id (§6.4). */
export function duplicatePlan(plan: Plan, newId: () => string = createId): Plan {
  return {
    ...plan,
    id: newId(),
    name: copyName(plan.name),
    exercises: plan.exercises.map((entry) => ({ ...entry, id: newId() })),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Valori proposti quando si aggiunge un esercizio (§7.11): quelli dell'ultima volta
 * in cui è stato eseguito, altrimenti i valori predefiniti del suo tipo di misura.
 */
export function proposedPlanExercise(
  exerciseId: string,
  sessions: readonly Session[],
  id: string = createId(),
): PlanExercise {
  const exercise = getExercise(exerciseId);
  if (!exercise) {
    throw new Error(`Esercizio sconosciuto: ${exerciseId}`);
  }
  const previous = lastPerformance(exerciseId, sessions)?.exercise ?? null;
  const clampSets = (value: number) => clamp(value, limits.sets.min, limits.sets.max);
  const clampRest = (value: number) => clamp(value, limits.restSeconds.min, limits.restSeconds.max);

  switch (exercise.measure) {
    case "reps": {
      const last = previous?.measure === "reps" ? previous : null;
      return {
        id,
        exerciseId,
        measure: "reps",
        sets: last ? clampSets(last.setsTarget) : 3,
        reps: last ? clamp(last.repsTarget, limits.reps.min, limits.reps.max) : 10,
        weightKg: last
          ? clamp(last.weightTargetKg, limits.weightKg.min, limits.weightKg.max)
          : startingWeightKg(exercise),
        restSeconds: last ? clampRest(last.restSeconds) : 90,
      };
    }
    case "time": {
      const last = previous?.measure === "time" ? previous : null;
      const range = limits.planDuration.time;
      return {
        id,
        exerciseId,
        measure: "time",
        sets: last ? clampSets(last.setsTarget) : 3,
        durationSeconds: last ? clamp(last.durationTargetSeconds, range.min, range.max) : 30,
        weightKg: last ? clamp(last.weightTargetKg, limits.weightKg.min, limits.weightKg.max) : 0,
        restSeconds: last ? clampRest(last.restSeconds) : 60,
      };
    }
    case "cardio": {
      const last = previous?.measure === "cardio" ? previous : null;
      const range = limits.planDuration.cardio;
      return {
        id,
        exerciseId,
        measure: "cardio",
        sets: last ? clampSets(last.setsTarget) : 1,
        durationSeconds: last ? clamp(last.durationTargetSeconds, range.min, range.max) : 20 * 60,
        restSeconds: last ? clampRest(last.restSeconds) : 0,
      };
    }
  }
}

/** Esercizio di sessione preparato da un esercizio di scheda: ogni serie parte con l'obiettivo. */
export function toSessionExercise(entry: PlanExercise, id: string): SessionExercise {
  const exercise = getExercise(entry.exerciseId);
  if (!exercise) {
    throw new Error(`Esercizio sconosciuto: ${entry.exerciseId}`);
  }
  const base = {
    id,
    exerciseId: entry.exerciseId,
    exerciseName: exercise.name,
    group: exercise.group,
    setsTarget: entry.sets,
    restSeconds: entry.restSeconds,
    skipped: false,
    note: "",
  };
  const numbers = Array.from({ length: entry.sets }, (_, index) => index + 1);
  switch (entry.measure) {
    case "reps":
      return {
        ...base,
        measure: "reps",
        repsTarget: entry.reps,
        weightTargetKg: entry.weightKg,
        sets: numbers.map((number) => ({
          number,
          reps: entry.reps,
          weightKg: entry.weightKg,
          rir: null,
          completedAt: null,
        })),
      };
    case "time":
      return {
        ...base,
        measure: "time",
        durationTargetSeconds: entry.durationSeconds,
        weightTargetKg: entry.weightKg,
        sets: numbers.map((number) => ({
          number,
          durationSeconds: entry.durationSeconds,
          weightKg: entry.weightKg,
          completedAt: null,
        })),
      };
    case "cardio":
      return {
        ...base,
        measure: "cardio",
        durationTargetSeconds: entry.durationSeconds,
        sets: numbers.map((number) => ({
          number,
          durationSeconds: entry.durationSeconds,
          distanceKm: null,
          completedAt: null,
        })),
      };
  }
}

/** Nuova sessione da una scheda: una copia indipendente, che la scheda non tocca più. */
export function createSessionFromPlan(plan: Plan, now: number, newId: () => string = createId): Session {
  return {
    id: newId(),
    planId: plan.id,
    planName: plan.name,
    planCategory: plan.category,
    startedAt: new Date(now).toISOString(),
    endedAt: null,
    elapsedSeconds: 0,
    runningSince: now,
    pausedAt: null,
    status: "running",
    selectedExerciseIndex: 0,
    restTimer: null,
    setTimer: null,
    note: "",
    exercises: plan.exercises.map((entry) => toSessionExercise(entry, newId())),
    completionPercent: null,
  };
}
