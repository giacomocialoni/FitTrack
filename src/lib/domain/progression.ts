/** Suggerimenti di progressione (specifica §7.5). */
import { getExercise, isBodyweight } from "./catalog";
import { isSetCompleted, roundTo, sortByStartDescending } from "./sessions";
import { type Plan, type PlanExercise, type Session, type SessionExercise, limits } from "./types";

export type ProgressionSuggestion =
  | { field: "weightKg"; value: number }
  | { field: "reps"; value: number }
  | { field: "durationSeconds"; value: number };

/**
 * L'esercizio nell'ultima sessione completata della scheda che lo contiene.
 * Le sessioni parziali non contano.
 */
function latestCompletedExercise(
  plan: Plan,
  entry: PlanExercise,
  sessions: readonly Session[],
): SessionExercise | null {
  for (const session of sortByStartDescending(sessions)) {
    if (session.status !== "completed" || session.planId !== plan.id) {
      continue;
    }
    const exercise = session.exercises.find((item) => item.exerciseId === entry.exerciseId);
    if (exercise) {
      return exercise;
    }
  }
  return null;
}

/** Gli obiettivi di quella sessione erano uguali a quelli attuali della scheda. */
function sameTargets(exercise: SessionExercise, entry: PlanExercise): boolean {
  if (exercise.setsTarget !== entry.sets || exercise.sets.length < entry.sets) {
    return false;
  }
  if (exercise.measure === "reps" && entry.measure === "reps") {
    return exercise.repsTarget === entry.reps && exercise.weightTargetKg === entry.weightKg;
  }
  if (exercise.measure === "time" && entry.measure === "time") {
    return (
      exercise.durationTargetSeconds === entry.durationSeconds &&
      exercise.weightTargetKg === entry.weightKg
    );
  }
  if (exercise.measure === "cardio" && entry.measure === "cardio") {
    return exercise.durationTargetSeconds === entry.durationSeconds;
  }
  return false;
}

/** Tutte le serie completate, con ripetizioni o durata pari o superiori all'obiettivo. */
function allSetsMet(exercise: SessionExercise): boolean {
  switch (exercise.measure) {
    case "reps":
      return exercise.sets.every((set) => isSetCompleted(set) && set.reps >= exercise.repsTarget);
    case "time":
      return exercise.sets.every(
        (set) => isSetCompleted(set) && set.durationSeconds >= exercise.durationTargetSeconds,
      );
    case "cardio":
      return exercise.sets.every(
        (set) => isSetCompleted(set) && set.durationSeconds >= exercise.durationTargetSeconds,
      );
  }
}

/** Incremento di carico: circa +5%, a passi di 0,5 kg, almeno 0,5 kg. */
export function weightIncrement(weightKg: number): number {
  return Math.max(0.5, Math.round(weightKg * 0.1) / 2);
}

/** +10% della durata arrotondato al passo indicato, almeno un passo. */
export function durationIncrement(seconds: number, step: number): number {
  return Math.max(step, Math.round((seconds * 0.1) / step) * step);
}

/** Il passo successivo per un esercizio della scheda, se la tabella ne prevede uno. */
export function nextStep(entry: PlanExercise): ProgressionSuggestion | null {
  if (entry.measure !== "cardio" && entry.weightKg > 0) {
    const value = Math.min(limits.weightKg.max, roundTo(entry.weightKg + weightIncrement(entry.weightKg), 2));
    return value > entry.weightKg ? { field: "weightKg", value } : null;
  }
  switch (entry.measure) {
    case "reps": {
      const exercise = getExercise(entry.exerciseId);
      if (exercise && isBodyweight(exercise) && entry.reps < limits.reps.max) {
        return { field: "reps", value: entry.reps + 1 };
      }
      return null;
    }
    case "time": {
      const max = limits.planDuration.time.max;
      const value = Math.min(max, entry.durationSeconds + durationIncrement(entry.durationSeconds, 5));
      return value > entry.durationSeconds ? { field: "durationSeconds", value } : null;
    }
    case "cardio": {
      const max = limits.planDuration.cardio.max;
      const value = Math.min(max, entry.durationSeconds + durationIncrement(entry.durationSeconds, 60));
      return value > entry.durationSeconds ? { field: "durationSeconds", value } : null;
    }
  }
}

/** Suggerimento per un esercizio della scheda, oppure null. */
export function progressionSuggestion(
  plan: Plan,
  entry: PlanExercise,
  sessions: readonly Session[],
): ProgressionSuggestion | null {
  const exercise = latestCompletedExercise(plan, entry, sessions);
  if (!exercise || !sameTargets(exercise, entry) || !allSetsMet(exercise)) {
    return null;
  }
  return nextStep(entry);
}

/** Tutti i suggerimenti di una scheda, esercizio per esercizio. */
export function planProgressionSuggestions(
  plan: Plan,
  sessions: readonly Session[],
): { entryId: string; suggestion: ProgressionSuggestion }[] {
  return plan.exercises.flatMap((entry) => {
    const suggestion = progressionSuggestion(plan, entry, sessions);
    return suggestion ? [{ entryId: entry.id, suggestion }] : [];
  });
}

/** Applica un suggerimento: la scheda cambia solo dopo una conferma esplicita. */
export function applySuggestion(entry: PlanExercise, suggestion: ProgressionSuggestion): PlanExercise {
  if (suggestion.field === "weightKg" && entry.measure !== "cardio") {
    return { ...entry, weightKg: suggestion.value };
  }
  if (suggestion.field === "reps" && entry.measure === "reps") {
    return { ...entry, reps: suggestion.value };
  }
  if (suggestion.field === "durationSeconds" && entry.measure !== "reps") {
    return { ...entry, durationSeconds: suggestion.value };
  }
  return entry;
}
