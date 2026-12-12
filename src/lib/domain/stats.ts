/** Settimane, serie consecutive e confronti tra periodi (specifica §7.1, §7.2, §7.8). */
import { getExercise } from "./catalog";
import { dayNumber, startOfWeek } from "./dates";
import { countsAsWorkout, isSetCompleted } from "./sessions";
import { type MuscleGroup, type Session, type SessionExercise, muscleGroups } from "./types";

/** Chiave della settimana: il lunedì alle 00:00 locali, in millisecondi. */
export function weekKey(date: Date): number {
  return startOfWeek(date).getTime();
}

/** Allenamenti fatti in ogni settimana. */
export function workoutsPerWeek(sessions: readonly Session[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const session of sessions) {
    if (!countsAsWorkout(session)) {
      continue;
    }
    const key = weekKey(new Date(session.startedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function workoutsInWeekOf(sessions: readonly Session[], date: Date): number {
  return workoutsPerWeek(sessions).get(weekKey(date)) ?? 0;
}

/**
 * Settimane consecutive con l'obiettivo raggiunto (§7.2): dalla settimana scorsa
 * indietro fino alla prima sotto l'obiettivo, più quella in corso se è già raggiunto.
 */
export function weeklyStreak(sessions: readonly Session[], weeklyGoal: number, now: Date): number {
  const goal = Math.max(1, weeklyGoal);
  const counts = workoutsPerWeek(sessions);
  const currentWeek = startOfWeek(now);
  let streak = (counts.get(currentWeek.getTime()) ?? 0) >= goal ? 1 : 0;
  const cursor = new Date(currentWeek);
  for (;;) {
    cursor.setDate(cursor.getDate() - 7);
    if ((counts.get(cursor.getTime()) ?? 0) < goal) {
      return streak;
    }
    streak += 1;
  }
}

/** Muscoli secondari che non hanno il nome di un gruppo (§7.8). */
const muscleAliases: ReadonlyMap<string, MuscleGroup> = new Map([
  ["pettorali", "Petto"],
  ["deltoidi anteriori", "Spalle"],
  ["deltoidi posteriori", "Spalle"],
  ["deltoidi stabilizzatori", "Spalle"],
  ["trapezio", "Schiena"],
  ["trapezio superiore", "Schiena"],
  ["trapezio medio", "Schiena"],
  ["romboidi", "Schiena"],
  ["muscoli della parte alta della schiena", "Schiena"],
  ["erettori spinali", "Schiena"],
  ["brachiale", "Bicipiti"],
  ["brachioradiale", "Bicipiti"],
  ["avambracci", "Bicipiti"],
  ["addominali", "Addome"],
]);

function normalize(text: string): string {
  return text.trim().toLocaleLowerCase("it-IT");
}

function groupOf(muscle: string): MuscleGroup | undefined {
  const name = normalize(muscle);
  return muscleGroups.find((group) => normalize(group) === name) ?? muscleAliases.get(name);
}

/**
 * Gruppi per cui conta una serie dell'esercizio: il gruppo principale e quelli dei
 * muscoli secondari del catalogo.
 */
export function targetMuscleGroups(exercise: SessionExercise): Set<MuscleGroup> {
  const definition = getExercise(exercise.exerciseId);
  const candidates = [exercise.group || definition?.group, ...(definition?.secondaryMuscles ?? [])];
  const groups = new Set<MuscleGroup>();
  for (const candidate of candidates) {
    const group = candidate ? groupOf(candidate) : undefined;
    if (group) {
      groups.add(group);
    }
  }
  return groups;
}

/**
 * Serie completate per un gruppo negli ultimi `days` giorni (oggi compreso) e nei
 * `days` giorni precedenti.
 */
export function periodSetCounts(
  sessions: readonly Session[],
  group: MuscleGroup,
  days: number,
  today: Date,
): { current: number; previous: number } {
  const todayNumber = dayNumber(today);
  const currentStart = todayNumber - days + 1;
  const previousStart = currentStart - days;
  let current = 0;
  let previous = 0;
  for (const session of sessions) {
    if (session.status !== "completed" && session.status !== "partial") {
      continue;
    }
    const day = dayNumber(new Date(session.startedAt));
    if (day < previousStart || day > todayNumber) {
      continue;
    }
    for (const exercise of session.exercises) {
      if (!targetMuscleGroups(exercise).has(group)) {
        continue;
      }
      const sets = exercise.sets.filter(isSetCompleted).length;
      if (day >= currentStart) {
        current += sets;
      } else {
        previous += sets;
      }
    }
  }
  return { current, previous };
}

export type PeriodChange =
  | { kind: "new" }
  | { kind: "none" }
  | { kind: "percent"; value: number };

/** Variazione tra due periodi (§7.8): "Nuovo" se prima era 0, "—" se sono entrambi 0. */
export function periodChange(current: number, previous: number): PeriodChange {
  if (previous === 0) {
    return current === 0 ? { kind: "none" } : { kind: "new" };
  }
  return { kind: "percent", value: Math.round(((current - previous) / previous) * 100) };
}
