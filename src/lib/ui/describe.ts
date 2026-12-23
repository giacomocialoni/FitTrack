/** Testi di serie, obiettivi e record, come li legge chi si allena (specifica §2 e §6.6). */
import { isSetCompleted } from "../domain/sessions";
import type {
  CardioSet,
  MeasureType,
  PlanExercise,
  RepsSet,
  SessionExercise,
  SessionStatus,
  TimeSet,
} from "../domain/types";
import type { ProgressionSuggestion } from "../domain/progression";
import type { NewRecord } from "../domain/sessions";
import { formatDuration, formatKg, formatNumber } from "./format";

export const measureLabels: Record<MeasureType, string> = {
  reps: "Ripetizioni",
  time: "A tempo",
  cardio: "Cardio",
};

export const sessionStatusLabels: Record<SessionStatus, string> = {
  running: "In corso",
  paused: "In pausa",
  completed: "Completato",
  partial: "Parziale",
};

export function formatKm(value: number): string {
  return `${formatNumber(value, 2)} km`;
}

function withWeight(text: string, weightKg: number): string {
  return weightKg > 0 ? `${text} · ${formatKg(weightKg)}` : text;
}

/** Obiettivo dell'esercizio: "3 × 8 · 40 kg", "2 × 30 s", "1 × 20 min". */
export function describeTarget(exercise: SessionExercise): string {
  switch (exercise.measure) {
    case "reps":
      return withWeight(`${exercise.setsTarget} × ${exercise.repsTarget}`, exercise.weightTargetKg);
    case "time":
      return withWeight(`${exercise.setsTarget} × ${formatDuration(exercise.durationTargetSeconds)}`, exercise.weightTargetKg);
    case "cardio":
      return `${exercise.setsTarget} × ${formatDuration(exercise.durationTargetSeconds)}`;
  }
}

/** Obiettivo di un esercizio della scheda, con le stesse parole di quello della sessione. */
export function describePlanEntry(entry: PlanExercise): string {
  switch (entry.measure) {
    case "reps":
      return withWeight(`${entry.sets} × ${entry.reps}`, entry.weightKg);
    case "time":
      return withWeight(`${entry.sets} × ${formatDuration(entry.durationSeconds)}`, entry.weightKg);
    case "cardio":
      return `${entry.sets} × ${formatDuration(entry.durationSeconds)}`;
  }
}

export function describeRest(seconds: number): string {
  return seconds > 0 ? `recupero ${formatDuration(seconds)}` : "senza recupero";
}

/** "40 kg × 8 · RIR 2"; a corpo libero "12 ripetizioni". */
export function describeRepsSet(set: RepsSet): string {
  const main = set.weightKg > 0 ? `${formatKg(set.weightKg)} × ${set.reps}` : `${set.reps} ripetizioni`;
  return set.rir === null ? main : `${main} · RIR ${set.rir}`;
}

/** "45 s", "1 min · 5 kg". */
export function describeTimeSet(set: TimeSet): string {
  return withWeight(formatDuration(set.durationSeconds), set.weightKg);
}

/** "20 min", "20 min · 2,4 km". */
export function describeCardioSet(set: CardioSet): string {
  const main = formatDuration(set.durationSeconds);
  return set.distanceKm === null ? main : `${main} · ${formatKm(set.distanceKm)}`;
}

/** Una serie dell'esercizio, a parole; vuoto se non esiste. */
export function describeSet(exercise: SessionExercise, index: number): string {
  switch (exercise.measure) {
    case "reps": {
      const set = exercise.sets[index];
      return set ? describeRepsSet(set) : "";
    }
    case "time": {
      const set = exercise.sets[index];
      return set ? describeTimeSet(set) : "";
    }
    case "cardio": {
      const set = exercise.sets[index];
      return set ? describeCardioSet(set) : "";
    }
  }
}

/** Una serie in due parti: il risultato e, in piccolo, il resto (RIR, carico o distanza). */
export interface SetParts {
  main: string;
  detail: string | null;
}

/**
 * Una serie per le righe dell'allenamento: "40 kg × 8" e "RIR 2", "45 s" e "5 kg",
 * "20 min" e "2,4 km". `short` toglie l'unità e abbrevia: "40 × 8", "12 rip". Null se non esiste.
 */
export function describeSetParts(exercise: SessionExercise, index: number, short = false): SetParts | null {
  switch (exercise.measure) {
    case "reps": {
      const set = exercise.sets[index];
      if (!set) {
        return null;
      }
      const loaded = `${short ? formatNumber(set.weightKg, 2) : formatKg(set.weightKg)} × ${set.reps}`;
      return {
        main: set.weightKg > 0 ? loaded : `${set.reps} ${short ? "rip" : "ripetizioni"}`,
        detail: set.rir === null ? null : `RIR ${set.rir}`,
      };
    }
    case "time": {
      const set = exercise.sets[index];
      return set
        ? { main: formatDuration(set.durationSeconds), detail: set.weightKg > 0 ? formatKg(set.weightKg) : null }
        : null;
    }
    case "cardio": {
      const set = exercise.sets[index];
      return set
        ? { main: formatDuration(set.durationSeconds), detail: set.distanceKm === null ? null : formatKm(set.distanceKm) }
        : null;
    }
  }
}

/** Le serie completate, una per voce: per "l'ultima volta" e per il riepilogo. */
export function describeCompletedSets(exercise: SessionExercise): string[] {
  return exercise.sets.flatMap((set, index) => (isSetCompleted(set) ? [describeSet(exercise, index)] : []));
}

/** Avanzamento di un esercizio nell'elenco: "1/3 serie", "Completato", "Saltato". */
export function describeProgress(exercise: SessionExercise): string {
  if (exercise.skipped) {
    return "Saltato";
  }
  const done = exercise.sets.filter(isSetCompleted).length;
  return done === exercise.sets.length ? "Completato" : `${done}/${exercise.sets.length} serie`;
}

/** Nuovo record a parole: "42,5 kg, prima 40 kg". */
export function describeRecord(record: NewRecord): string {
  switch (record.measure) {
    case "reps":
      return `${formatKg(record.weightKg)}, prima ${formatKg(record.previousWeightKg)}`;
    case "time":
      return `${formatDuration(record.durationSeconds)}, prima ${formatDuration(record.previousDurationSeconds)}`;
    case "cardio":
      return `${formatKm(record.distanceKm)}, prima ${formatKm(record.previousDistanceKm)}`;
  }
}

const suggestionLabels: Record<ProgressionSuggestion["field"], string> = {
  weightKg: "Carico",
  reps: "Ripetizioni",
  durationSeconds: "Durata",
};

/** Un suggerimento di progressione (§7.5): "Carico 52,5 → 55 kg", "Durata 45 s → 50 s". */
export function describeSuggestion(entry: PlanExercise, suggestion: ProgressionSuggestion): string {
  const label = suggestionLabels[suggestion.field];
  switch (suggestion.field) {
    case "weightKg":
      return `${label} ${formatNumber("weightKg" in entry ? entry.weightKg : 0, 2)} → ${formatKg(suggestion.value)}`;
    case "reps":
      return `${label} ${"reps" in entry ? entry.reps : 0} → ${suggestion.value}`;
    case "durationSeconds":
      return `${label} ${formatDuration("durationSeconds" in entry ? entry.durationSeconds : 0)} → ${formatDuration(suggestion.value)}`;
  }
}

/** Quando: "oggi", "ieri", "3 giorni fa"; "mai" se non è ancora successo. */
export function describeDaysAgo(days: number | null): string {
  if (days === null) {
    return "mai";
  }
  if (days === 0) {
    return "oggi";
  }
  return days === 1 ? "ieri" : `${days} giorni fa`;
}
