/** Peso corporeo (specifica §5.4 e §6.8): misure in kg con una cifra decimale. */
import { startOfDay } from "./dates";
import { roundTo } from "./sessions";
import { type BodyWeightEntry, limits } from "./types";

/** Peso proposto per la prima misura, quando non ce n'è nessuna da cui partire. */
export const firstWeightKg = 70;

export function roundWeight(weightKg: number): number {
  return roundTo(weightKg, 1);
}

/** Ordine delle misure: dalla meno recente; a parità di istante, per id. */
export function compareWeightEntries(first: BodyWeightEntry, second: BodyWeightEntry): number {
  return Date.parse(first.measuredAt) - Date.parse(second.measuredAt) || first.id.localeCompare(second.id);
}

/** Aggiunge una misura al posto giusto, senza cambiare le altre. */
export function insertWeightEntry(entries: readonly BodyWeightEntry[], entry: BodyWeightEntry): BodyWeightEntry[] {
  return [...entries, entry].sort(compareWeightEntries);
}

export function removeWeightEntry(entries: readonly BodyWeightEntry[], entryId: string): BodyWeightEntry[] {
  return entries.filter((entry) => entry.id !== entryId);
}

export interface LatestWeight {
  latest: BodyWeightEntry;
  /** La misura prima dell'ultima; null se ce n'è una sola. */
  previous: BodyWeightEntry | null;
  /** Ultima meno precedente, in kg con una cifra decimale; null senza una misura precedente. */
  change: number | null;
}

/** Ultima misura e variazione rispetto alla precedente. */
export function latestWeight(entries: readonly BodyWeightEntry[]): LatestWeight | null {
  const sorted = [...entries].sort(compareWeightEntries);
  const latest = sorted.at(-1);
  if (!latest) {
    return null;
  }
  const previous = sorted.at(-2) ?? null;
  return { latest, previous, change: previous ? roundWeight(latest.weightKg - previous.weightKg) : null };
}

export type WeightProblem = "weight" | "future";

/** Cosa non va in una misura da salvare: peso fuori dai limiti o istante nel futuro. */
export function weightProblem(weightKg: number, measuredAt: Date, now: Date): WeightProblem | null {
  const { min, max } = limits.bodyWeightKg;
  if (!Number.isFinite(weightKg) || roundWeight(weightKg) < min || roundWeight(weightKg) > max) {
    return "weight";
  }
  // I campi di data e ora arrivano al minuto: conta il minuto in corso come adesso.
  if (measuredAt.getTime() > now.getTime() + 60_000) {
    return "future";
  }
  return null;
}

export function createWeightEntry(weightKg: number, measuredAt: Date, id: string): BodyWeightEntry {
  return { id, measuredAt: measuredAt.toISOString(), weightKg: roundWeight(weightKg) };
}

/** Periodi del grafico: ultimi 7 giorni, 30 giorni o 12 mesi (§6.8). */
export const weightPeriods = [7, 30, 365] as const;
export type WeightPeriod = (typeof weightPeriods)[number];

/** Gli ultimi `days` giorni, oggi compreso, fino ad adesso: l'asse copre tutto il periodo. */
export function weightWindow(days: number, now: Date): { from: number; to: number } {
  const start = startOfDay(now);
  start.setDate(start.getDate() - (days - 1));
  return { from: start.getTime(), to: now.getTime() };
}

export interface WeightPoint {
  t: number;
  value: number;
  id: string;
}

/** Le misure del periodo così come sono: nessun punto inventato per i giorni senza misure. */
export function weightPoints(entries: readonly BodyWeightEntry[], days: number, now: Date): WeightPoint[] {
  const { from } = weightWindow(days, now);
  return [...entries].sort(compareWeightEntries).flatMap((entry) => {
    const t = Date.parse(entry.measuredAt);
    return t >= from ? [{ t, value: entry.weightKg, id: entry.id }] : [];
  });
}

export interface RecentWeight {
  entry: BodyWeightEntry;
  /** Rispetto alla misura prima; null per la prima in assoluto. */
  change: number | null;
}

/** Le ultime misure, dalla più recente, con la variazione rispetto a quella prima. */
export function recentWeights(entries: readonly BodyWeightEntry[], count = 5): RecentWeight[] {
  const sorted = [...entries].sort(compareWeightEntries);
  return sorted
    .map((entry, index) => {
      const previous = sorted[index - 1];
      return { entry, change: previous ? roundWeight(entry.weightKg - previous.weightKg) : null };
    })
    .slice(-count)
    .reverse();
}
