/**
 * Progressi (specifica §6.7): la settimana in numeri, le serie per gruppo muscolare,
 * l'andamento di ogni esercizio e i record. Contano solo le sessioni completate e parziali.
 */
import { getExercise } from "./catalog";
import { lastDays, startOfDay, startOfWeek } from "./dates";
import { countCompletedSets, countsAsWorkout, isConcluded, isSetCompleted, roundTo, sessionVolume } from "./sessions";
import { type PeriodChange, periodChange, periodSetCounts, targetMuscleGroups, weekKey } from "./stats";
import { type MeasureType, type MuscleGroup, muscleGroups, type Session, type SessionExercise } from "./types";

/** Gruppo di un esercizio fuori dal catalogo e senza un gruppo salvato. */
export const otherGroup = "Altro";

function sameText(first: string, second: string): boolean {
  return first.trim().toLocaleLowerCase("it-IT") === second.trim().toLocaleLowerCase("it-IT");
}

function byStart(first: Session, second: Session): number {
  return Date.parse(first.startedAt) - Date.parse(second.startedAt) || first.id.localeCompare(second.id);
}

function inWeek(session: Session, week: number): boolean {
  return weekKey(new Date(session.startedAt)) === week;
}

function completedSets(exercise: SessionExercise): number {
  return exercise.sets.filter(isSetCompleted).length;
}

// --- La settimana in numeri -------------------------------------------------------

export interface WeekNumbers {
  /** Allenamenti con almeno una serie completata. */
  workouts: number;
  /** Serie completate. */
  sets: number;
  /** Volume (§7.6), in kg. */
  volumeKg: number;
}

/** La settimana di `now`, da lunedì a domenica. */
export function weekNumbers(sessions: readonly Session[], now: Date): WeekNumbers {
  const week = weekKey(now);
  const numbers: WeekNumbers = { workouts: 0, sets: 0, volumeKg: 0 };
  for (const session of sessions) {
    if (!isConcluded(session) || !inWeek(session, week)) {
      continue;
    }
    numbers.workouts += countsAsWorkout(session) ? 1 : 0;
    numbers.sets += countCompletedSets(session);
    numbers.volumeKg += sessionVolume(session);
  }
  numbers.volumeKg = roundTo(numbers.volumeKg, 2);
  return numbers;
}

// --- Gruppi muscolari -----------------------------------------------------------------

/**
 * Gruppo principale dell'esercizio: quello salvato nella sessione se è un gruppo noto,
 * altrimenti quello del catalogo, altrimenti il nome salvato così com'è.
 */
export function primaryGroup(exercise: SessionExercise): string {
  const saved = exercise.group.trim();
  const known = muscleGroups.find((group) => sameText(group, saved));
  return known ?? getExercise(exercise.exerciseId)?.group ?? (saved || otherGroup);
}

export interface GroupSets {
  group: string;
  sets: number;
}

/**
 * Serie completate nella settimana per gruppo principale, dalla più alta (§6.7).
 * Ogni serie conta una volta sola: il totale è quello della settimana.
 */
export function weekSetsByGroup(sessions: readonly Session[], now: Date): GroupSets[] {
  const week = weekKey(now);
  const counts = new Map<string, number>();
  for (const session of sessions) {
    if (!isConcluded(session) || !inWeek(session, week)) {
      continue;
    }
    for (const exercise of session.exercises) {
      const sets = completedSets(exercise);
      if (sets > 0) {
        const group = primaryGroup(exercise);
        counts.set(group, (counts.get(group) ?? 0) + sets);
      }
    }
  }
  return [...counts]
    .map(([group, sets]) => ({ group, sets }))
    .sort((first, second) => second.sets - first.sets || first.group.localeCompare(second.group, "it-IT"));
}

export const analysisPeriods = [7, 30, 365] as const;
export type AnalysisPeriod = (typeof analysisPeriods)[number];

export interface GroupPeriod {
  days: AnalysisPeriod;
  current: number;
  previous: number;
  change: PeriodChange;
}

/**
 * Serie di un gruppo negli ultimi 7, 30 e 365 giorni, oggi compreso, confrontate con
 * il periodo precedente di pari durata (§7.8). Contano anche i muscoli secondari.
 */
export function groupPeriods(sessions: readonly Session[], group: MuscleGroup, today: Date): GroupPeriod[] {
  return analysisPeriods.map((days) => {
    const { current, previous } = periodSetCounts(sessions, group, days, today);
    return { days, current, previous, change: periodChange(current, previous) };
  });
}

export interface WeekSets {
  /** Lunedì alle 00:00 locali, in millisecondi. */
  weekStart: number;
  sets: number;
}

/** Serie di un gruppo, muscoli secondari compresi, nelle ultime `weeks` settimane (quella in corso è l'ultima). */
export function weeklyGroupSets(sessions: readonly Session[], group: MuscleGroup, weeks: number, now: Date): WeekSets[] {
  const current = startOfWeek(now);
  const starts = Array.from({ length: weeks }, (_, index) => {
    const start = new Date(current);
    start.setDate(start.getDate() - (weeks - 1 - index) * 7);
    return start.getTime();
  });
  const counts = new Map(starts.map((start) => [start, 0]));
  for (const session of sessions) {
    const week = weekKey(new Date(session.startedAt));
    if (!isConcluded(session) || !counts.has(week)) {
      continue;
    }
    for (const exercise of session.exercises) {
      if (targetMuscleGroups(exercise).has(group)) {
        counts.set(week, (counts.get(week) ?? 0) + completedSets(exercise));
      }
    }
  }
  return starts.map((weekStart) => ({ weekStart, sets: counts.get(weekStart) ?? 0 }));
}

/** Il gruppo da analizzare se non se n'è scelto uno: il più allenato negli ultimi 30 giorni. */
export function busiestGroup(sessions: readonly Session[], today: Date): MuscleGroup {
  let best: MuscleGroup = muscleGroups[0];
  let bestSets = 0;
  for (const group of muscleGroups) {
    const { current } = periodSetCounts(sessions, group, 30, today);
    if (current > bestSets) {
      best = group;
      bestSets = current;
    }
  }
  return best;
}

// --- Esercizi ---------------------------------------------------------------------------

/** Un esercizio in una sessione: tutte le volte che compare, solo le serie completate. */
export interface ExerciseSessionEntry {
  sessionId: string;
  startedAt: string;
  sets: number;
  /** `reps` e `time`: carico massimo. */
  maxWeightKg: number;
  /** `reps`: ripetizioni massime in una serie. */
  maxReps: number;
  /** `time` e `cardio`: la serie più lunga. */
  maxDurationSeconds: number;
  /** `cardio`: durata totale. */
  totalDurationSeconds: number;
  /** `cardio`: distanza totale; null se nessuna serie ha la distanza. */
  totalDistanceKm: number | null;
}

export interface ExerciseHistory {
  exerciseId: string;
  /** Il nome del catalogo; per un esercizio che non c'è più, quello salvato nella sessione (§9). */
  name: string;
  group: string;
  measure: MeasureType;
  /** Dalla sessione meno recente. */
  entries: ExerciseSessionEntry[];
}

function summarize(session: Session, occurrences: readonly SessionExercise[]): ExerciseSessionEntry {
  const entry: ExerciseSessionEntry = {
    sessionId: session.id,
    startedAt: session.startedAt,
    sets: 0,
    maxWeightKg: 0,
    maxReps: 0,
    maxDurationSeconds: 0,
    totalDurationSeconds: 0,
    totalDistanceKm: null,
  };
  for (const exercise of occurrences) {
    switch (exercise.measure) {
      case "reps":
        for (const set of exercise.sets.filter(isSetCompleted)) {
          entry.sets += 1;
          entry.maxWeightKg = Math.max(entry.maxWeightKg, set.weightKg);
          entry.maxReps = Math.max(entry.maxReps, set.reps);
        }
        break;
      case "time":
        for (const set of exercise.sets.filter(isSetCompleted)) {
          entry.sets += 1;
          entry.maxWeightKg = Math.max(entry.maxWeightKg, set.weightKg);
          entry.maxDurationSeconds = Math.max(entry.maxDurationSeconds, set.durationSeconds);
        }
        break;
      case "cardio":
        for (const set of exercise.sets.filter(isSetCompleted)) {
          entry.sets += 1;
          entry.maxDurationSeconds = Math.max(entry.maxDurationSeconds, set.durationSeconds);
          entry.totalDurationSeconds += set.durationSeconds;
          if (set.distanceKm !== null) {
            entry.totalDistanceKm = roundTo((entry.totalDistanceKm ?? 0) + set.distanceKm, 2);
          }
        }
        break;
    }
  }
  return entry;
}

/**
 * Tutti gli esercizi con almeno una serie completata, dal più recente. Se un esercizio
 * ha cambiato tipo di misura, vale l'ultimo: i valori di prima non sarebbero confrontabili.
 */
export function exerciseHistories(sessions: readonly Session[]): ExerciseHistory[] {
  const histories = new Map<string, ExerciseHistory>();
  for (const session of sessions.filter(isConcluded).sort(byStart)) {
    const occurrences = new Map<string, SessionExercise[]>();
    for (const exercise of session.exercises) {
      if (exercise.sets.some(isSetCompleted)) {
        occurrences.set(exercise.exerciseId, [...(occurrences.get(exercise.exerciseId) ?? []), exercise]);
      }
    }
    for (const [exerciseId, list] of occurrences) {
      const latest = list.at(-1) as SessionExercise;
      const same = list.filter((exercise) => exercise.measure === latest.measure);
      let history = histories.get(exerciseId);
      if (!history || history.measure !== latest.measure) {
        history = { exerciseId, name: "", group: "", measure: latest.measure, entries: [] };
        histories.set(exerciseId, history);
      }
      history.name = getExercise(exerciseId)?.name ?? latest.exerciseName;
      history.group = primaryGroup(latest);
      history.entries.push(summarize(session, same));
    }
  }
  return [...histories.values()].sort(
    (first, second) =>
      Date.parse(second.entries.at(-1)?.startedAt ?? "") - Date.parse(first.entries.at(-1)?.startedAt ?? "") ||
      first.name.localeCompare(second.name, "it-IT"),
  );
}

/** Record personali di un esercizio (§6.7), con la data dell'ultima sessione. */
export type ExerciseRecords =
  | {
      measure: "reps";
      lastDate: string;
      /** Ultimo risultato: carico massimo e ripetizioni massime dell'ultima sessione. */
      lastWeightKg: number;
      lastReps: number;
      /** 0 se non è mai stato caricato: "corpo libero". */
      bestWeightKg: number;
      bestReps: number;
    }
  | { measure: "time"; lastDate: string; bestDurationSeconds: number }
  | {
      measure: "cardio";
      lastDate: string;
      /** Durata e distanza più lunghe in una sessione. */
      bestDurationSeconds: number;
      bestDistanceKm: number | null;
    };

export function exerciseRecords(history: ExerciseHistory): ExerciseRecords {
  const { entries } = history;
  const last = entries.at(-1);
  const lastDate = last?.startedAt ?? "";
  const best = (pick: (entry: ExerciseSessionEntry) => number) => Math.max(0, ...entries.map(pick));
  switch (history.measure) {
    case "reps":
      return {
        measure: "reps",
        lastDate,
        lastWeightKg: last?.maxWeightKg ?? 0,
        lastReps: last?.maxReps ?? 0,
        bestWeightKg: best((entry) => entry.maxWeightKg),
        bestReps: best((entry) => entry.maxReps),
      };
    case "time":
      return { measure: "time", lastDate, bestDurationSeconds: best((entry) => entry.maxDurationSeconds) };
    case "cardio": {
      const distances = entries.flatMap((entry) => (entry.totalDistanceKm === null ? [] : [entry.totalDistanceKm]));
      return {
        measure: "cardio",
        lastDate,
        bestDurationSeconds: best((entry) => entry.totalDurationSeconds),
        bestDistanceKm: distances.length > 0 ? Math.max(...distances) : null,
      };
    }
  }
}

/** Per quanti giorni un nuovo record resta segnato nell'elenco degli esercizi (§7.12). */
export const recentRecordDays = 30;

/**
 * Il valore principale di una sessione, lo stesso del record mostrato nell'elenco (§7.12).
 * Null se in quella sessione manca (la distanza non registrata).
 */
function mainValue(history: ExerciseHistory, entry: ExerciseSessionEntry, loaded: boolean, withDistance: boolean): number | null {
  switch (history.measure) {
    case "reps":
      return loaded ? entry.maxWeightKg : entry.maxReps;
    case "time":
      return entry.maxDurationSeconds;
    case "cardio":
      return withDistance ? entry.totalDistanceKm : entry.totalDurationSeconds;
  }
}

/**
 * L'ultima sessione in cui l'esercizio ha battuto il suo record principale, se è degli
 * ultimi `days` giorni (§7.12). La prima volta non è un record: serve un valore di prima.
 */
export function recentRecord(history: ExerciseHistory, now: Date, days = recentRecordDays): ExerciseSessionEntry | null {
  const loaded = history.entries.some((entry) => entry.maxWeightKg > 0);
  const withDistance = history.entries.some((entry) => entry.totalDistanceKm !== null);
  let best: number | null = null;
  let latest: ExerciseSessionEntry | null = null;
  for (const entry of history.entries) {
    const value = mainValue(history, entry, loaded, withDistance);
    if (value === null) {
      continue;
    }
    if (best !== null && value > best) {
      latest = entry;
    }
    best = Math.max(best ?? value, value);
  }
  return latest && Date.parse(latest.startedAt) >= lastDays(days, now).from ? latest : null;
}

/** Cosa si può seguire nel grafico di un esercizio (§6.7). */
export type ExerciseMetric = "weight" | "reps" | "duration" | "distance";

/** Periodi del grafico di un esercizio: ultimi 3 mesi, ultimi 12 mesi o da sempre (§6.7). */
export const exercisePeriods = [90, 365, "all"] as const;
export type ExercisePeriod = (typeof exercisePeriods)[number];

/** Il periodo del grafico: gli ultimi giorni fino ad adesso, oppure dal giorno della prima sessione. */
export function exerciseWindow(history: ExerciseHistory, period: ExercisePeriod, now: Date): { from: number; to: number } {
  if (period !== "all") {
    return lastDays(period, now);
  }
  const first = history.entries[0];
  const from = startOfDay(first ? new Date(first.startedAt) : now).getTime();
  return { from: Math.min(from, now.getTime()), to: now.getTime() };
}

/**
 * - `reps`: carico massimo e ripetizioni massime; solo le ripetizioni se non è mai stato caricato.
 * - `time`: la serie più lunga.
 * - `cardio`: durata totale e, se registrata almeno una volta, distanza totale.
 */
export function exerciseMetrics(history: ExerciseHistory): ExerciseMetric[] {
  switch (history.measure) {
    case "reps":
      return history.entries.some((entry) => entry.maxWeightKg > 0) ? ["weight", "reps"] : ["reps"];
    case "time":
      return ["duration"];
    case "cardio":
      return history.entries.some((entry) => entry.totalDistanceKm !== null) ? ["duration", "distance"] : ["duration"];
  }
}

export interface MetricPoint {
  /** Inizio della sessione, in millisecondi. */
  t: number;
  value: number;
  sessionId: string;
}

/**
 * Un punto per sessione. Le sessioni senza quel dato restano fuori, senza inventare valori:
 * la distanza non registrata e il carico delle sessioni a corpo libero.
 */
export function exerciseSeries(history: ExerciseHistory, metric: ExerciseMetric): MetricPoint[] {
  return history.entries.flatMap((entry) => {
    const value =
      metric === "weight"
        ? entry.maxWeightKg > 0
          ? entry.maxWeightKg
          : null
        : metric === "reps"
          ? entry.maxReps
          : metric === "distance"
            ? entry.totalDistanceKm
            : history.measure === "cardio"
              ? entry.totalDurationSeconds
              : entry.maxDurationSeconds;
    return value === null ? [] : [{ t: Date.parse(entry.startedAt), value, sessionId: entry.sessionId }];
  });
}
