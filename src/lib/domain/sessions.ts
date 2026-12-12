/** Regole sulle sessioni: completamento, volume, record (specifica §7.6, §7.7, §7.9). */
import type { MeasureType, Session, SessionExercise, SessionSet } from "./types";

// Le regole qui sotto valgono per sessioni già lette e controllate (validation.ts).
import { isConcludedStatus } from "./validation";

export function isConcluded(session: Session): boolean {
  return isConcludedStatus(session.status);
}

export function isSetCompleted(set: SessionSet): boolean {
  return set.completedAt !== null;
}

export function countCompletedSets(session: Session): number {
  return session.exercises.reduce(
    (total, exercise) => total + exercise.sets.filter(isSetCompleted).length,
    0,
  );
}

export function countPlannedSets(session: Session): number {
  return session.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
}

/** Un allenamento "fatto": sessione conclusa con almeno una serie completata. */
export function countsAsWorkout(session: Session): boolean {
  return isConcluded(session) && countCompletedSets(session) > 0;
}

/** Credito di ogni serie: min(eseguito ÷ obiettivo, 1) se completata, 0 altrimenti. */
export function setCredits(exercise: SessionExercise): number[] {
  const credit = (completedAt: string | null, performed: number, target: number) =>
    completedAt === null ? 0 : Math.min(performed / target, 1);
  switch (exercise.measure) {
    case "reps":
      return exercise.sets.map((set) => credit(set.completedAt, set.reps, exercise.repsTarget));
    case "time":
      return exercise.sets.map((set) =>
        credit(set.completedAt, set.durationSeconds, exercise.durationTargetSeconds),
      );
    case "cardio":
      return exercise.sets.map((set) =>
        credit(set.completedAt, set.durationSeconds, exercise.durationTargetSeconds),
      );
  }
}

/**
 * Percentuale di completamento v2 (§7.9): media dei crediti delle serie, tutte con
 * lo stesso peso. Le serie degli esercizi rimossi non ci sono più; quelle non
 * completate degli esercizi saltati restano e valgono 0.
 */
export function completionPercent(session: Session): number {
  const credits = session.exercises.flatMap(setCredits);
  if (credits.length === 0) {
    return 0;
  }
  const total = credits.reduce((sum, value) => sum + value, 0);
  return Math.round((total / credits.length) * 100);
}

/** Percentuale da mostrare: quella salvata alla conclusione, altrimenti calcolata ora. */
export function sessionPercent(session: Session): number {
  return session.completionPercent ?? completionPercent(session);
}

/** Volume (§7.6): carico × ripetizioni delle serie completate, solo esercizi a ripetizioni. */
export function sessionVolume(session: Session): number {
  let volume = 0;
  for (const exercise of session.exercises) {
    if (exercise.measure !== "reps") {
      continue;
    }
    for (const set of exercise.sets) {
      if (isSetCompleted(set)) {
        volume += set.weightKg * set.reps;
      }
    }
  }
  return volume;
}

/** Sessioni concluse dalla più recente. */
export function sortByStartDescending(sessions: readonly Session[]): Session[] {
  return [...sessions].sort(
    (first, second) =>
      Date.parse(second.startedAt) - Date.parse(first.startedAt) || second.id.localeCompare(first.id),
  );
}

/**
 * Ultima volta in cui un esercizio è stato eseguito: la sessione conclusa più
 * recente in cui ha almeno una serie completata.
 */
export function lastPerformance(
  exerciseId: string,
  sessions: readonly Session[],
  excludeSessionId?: string,
): { session: Session; exercise: SessionExercise } | null {
  for (const session of sortByStartDescending(sessions)) {
    if (session.id === excludeSessionId || !isConcluded(session)) {
      continue;
    }
    const exercise = session.exercises.find(
      (item) => item.exerciseId === exerciseId && item.sets.some(isSetCompleted),
    );
    if (exercise) {
      return { session, exercise };
    }
  }
  return null;
}

export type NewRecord =
  | { exerciseId: string; exerciseName: string; measure: "reps"; weightKg: number; previousWeightKg: number }
  | { exerciseId: string; exerciseName: string; measure: "time"; durationSeconds: number; previousDurationSeconds: number }
  | { exerciseId: string; exerciseName: string; measure: "cardio"; distanceKm: number; previousDistanceKm: number };

interface ExerciseBest {
  exerciseName: string;
  measure: MeasureType;
  /** reps: carico massimo; time: serie più lunga; cardio: distanza totale della sessione. */
  value: number | null;
}

/** Migliori valori di una sessione, per esercizio (un esercizio può comparire più volte). */
function sessionBests(session: Session): Map<string, ExerciseBest> {
  const bests = new Map<string, ExerciseBest>();
  for (const exercise of session.exercises) {
    const completed = exercise.sets.filter(isSetCompleted);
    if (completed.length === 0) {
      continue;
    }
    const current = bests.get(exercise.exerciseId);
    if (current && current.measure !== exercise.measure) {
      continue;
    }
    let value: number | null = current?.value ?? null;
    switch (exercise.measure) {
      case "reps":
        for (const set of exercise.sets) {
          if (isSetCompleted(set)) {
            value = Math.max(value ?? set.weightKg, set.weightKg);
          }
        }
        break;
      case "time":
        for (const set of exercise.sets) {
          if (isSetCompleted(set)) {
            value = Math.max(value ?? set.durationSeconds, set.durationSeconds);
          }
        }
        break;
      case "cardio": {
        const distances = exercise.sets
          .filter(isSetCompleted)
          .map((set) => set.distanceKm)
          .filter((distance): distance is number => distance !== null);
        if (distances.length > 0) {
          value = roundTo((value ?? 0) + distances.reduce((sum, distance) => sum + distance, 0), 2);
        }
        break;
      }
    }
    bests.set(exercise.exerciseId, {
      exerciseName: exercise.exerciseName,
      measure: exercise.measure,
      value,
    });
  }
  return bests;
}

/**
 * Nuovi record di una sessione rispetto alle altre (§7.7). Servono dati precedenti:
 * al primo utilizzo di un esercizio non c'è record.
 */
export function findNewRecords(session: Session, otherSessions: readonly Session[]): NewRecord[] {
  const previous = new Map<string, { measure: MeasureType; value: number }>();
  for (const other of otherSessions) {
    if (other.id === session.id || !isConcluded(other)) {
      continue;
    }
    for (const [exerciseId, best] of sessionBests(other)) {
      if (best.value === null) {
        continue;
      }
      const known = previous.get(exerciseId);
      if (!known) {
        previous.set(exerciseId, { measure: best.measure, value: best.value });
      } else if (known.measure === best.measure) {
        known.value = Math.max(known.value, best.value);
      }
    }
  }

  const records: NewRecord[] = [];
  for (const [exerciseId, best] of sessionBests(session)) {
    const before = previous.get(exerciseId);
    if (best.value === null || !before || before.measure !== best.measure || best.value <= before.value) {
      continue;
    }
    switch (best.measure) {
      case "reps":
        if (best.value > 0) {
          records.push({
            exerciseId,
            exerciseName: best.exerciseName,
            measure: "reps",
            weightKg: best.value,
            previousWeightKg: before.value,
          });
        }
        break;
      case "time":
        records.push({
          exerciseId,
          exerciseName: best.exerciseName,
          measure: "time",
          durationSeconds: best.value,
          previousDurationSeconds: before.value,
        });
        break;
      case "cardio":
        records.push({
          exerciseId,
          exerciseName: best.exerciseName,
          measure: "cardio",
          distanceKm: best.value,
          previousDistanceKm: before.value,
        });
        break;
    }
  }
  return records;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
