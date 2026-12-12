/** Dati nel formato della v1, per i test di conversione, importazione e migrazione. */

export function v1Entry(exerciseId: string, extra: Record<string, unknown> = {}) {
  return { id: `${exerciseId}-0`, exerciseId, sets: 3, reps: 10, weightKg: 20, restSeconds: 90, ...extra };
}

export function v1Plan(exercises: Record<string, unknown>[], extra: Record<string, unknown> = {}) {
  return { id: "plan", name: "Full body", description: "", iconId: "full-body", exercises, ...extra };
}

export function v1Set(
  number: number,
  reps: number,
  weightKg: number,
  completedAt: string | null = "2026-11-01T18:10:00+01:00",
) {
  return { number, reps, weightKg, rir: null, completedAt };
}

export function v1Exercise(exerciseId: string, name: string, repsTarget: number, sets: ReturnType<typeof v1Set>[]) {
  return {
    exerciseId,
    exerciseName: name,
    group: "Petto",
    setsTarget: sets.length,
    repsTarget,
    weightTargetKg: sets[0]?.weightKg ?? 0,
    restSeconds: 90,
    sets,
  };
}

export function v1Session(id: string, exercises: unknown[], extra: Record<string, unknown> = {}) {
  return {
    id,
    planId: "plan",
    planName: "Full body",
    planIconId: "full-body",
    startedAt: "2026-11-01T18:00:00+01:00",
    endedAt: "2026-11-01T19:00:00+01:00",
    elapsedSeconds: 3000,
    runningSince: null,
    pausedAt: null,
    status: "completed",
    selectedExerciseIndex: 0,
    restTimer: null,
    exercises,
    ...extra,
  };
}

/** localStorage finto, in sola lettura come lo vede la migrazione. */
export function fakeStorage(entries: Record<string, string>) {
  const values = new Map(Object.entries(entries));
  return {
    values,
    reader: { getItem: (key: string) => values.get(key) ?? null },
  };
}
