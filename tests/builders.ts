/** Costruttori di dati di prova, condivisi dai test. */
import { createSessionFromPlan } from "../src/lib/domain/plans";
import { completionPercent } from "../src/lib/domain/sessions";
import type {
  CardioPlanExercise,
  Plan,
  PlanExercise,
  RepsPlanExercise,
  Session,
  SessionExercise,
  TimePlanExercise,
} from "../src/lib/domain/types";

export function sequentialIds(prefix: string): () => string {
  let next = 0;
  return () => `${prefix}-${++next}`;
}

export function repsEntry(
  exerciseId: string,
  sets: number,
  reps: number,
  weightKg: number,
  restSeconds = 90,
): RepsPlanExercise {
  return { id: `${exerciseId}-entry`, exerciseId, measure: "reps", sets, reps, weightKg, restSeconds };
}

export function timeEntry(
  exerciseId: string,
  sets: number,
  durationSeconds: number,
  weightKg = 0,
  restSeconds = 60,
): TimePlanExercise {
  return { id: `${exerciseId}-entry`, exerciseId, measure: "time", sets, durationSeconds, weightKg, restSeconds };
}

export function cardioEntry(
  exerciseId: string,
  sets: number,
  durationSeconds: number,
  restSeconds = 0,
): CardioPlanExercise {
  return { id: `${exerciseId}-entry`, exerciseId, measure: "cardio", sets, durationSeconds, restSeconds };
}

export function makePlan(id: string, exercises: PlanExercise[], name = `Scheda ${id}`): Plan {
  return { id, name, description: "", category: "generic", exercises };
}

/**
 * Sessione conclusa da una scheda. Per default ogni serie è completata con i valori
 * obiettivo; `edit` può cambiare serie ed esercizi prima del calcolo della percentuale.
 */
export function concludedSession(
  plan: Plan,
  startedAt: string,
  options: {
    id?: string;
    status?: "completed" | "partial";
    completeAll?: boolean;
    edit?: (exercises: SessionExercise[]) => void;
  } = {},
): Session {
  const ids = sequentialIds(options.id ?? `session-${startedAt}`);
  const session = createSessionFromPlan(plan, Date.parse(startedAt), ids);
  session.id = options.id ?? session.id;
  session.startedAt = startedAt;
  if (options.completeAll !== false) {
    for (const exercise of session.exercises) {
      for (const set of exercise.sets) {
        set.completedAt = startedAt;
      }
    }
  }
  options.edit?.(session.exercises);
  session.status = options.status ?? "completed";
  session.endedAt = new Date(Date.parse(startedAt) + 3_600_000).toISOString();
  session.elapsedSeconds = 3000;
  session.runningSince = null;
  session.completionPercent = completionPercent(session);
  return session;
}
