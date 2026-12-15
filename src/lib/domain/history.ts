/** Storico (specifica §6.3): sessioni concluse, filtri, totali e mesi. */
import { countCompletedSets, isConcluded, sortByStartDescending } from "./sessions";
import type { Session } from "./types";

export const historyFilters = ["all", "completed", "partial"] as const;
export type HistoryFilter = (typeof historyFilters)[number];

function matches(session: Session, filter: HistoryFilter): boolean {
  return isConcluded(session) && (filter === "all" || session.status === filter);
}

/** Le sessioni concluse che passano il filtro, dalla più recente. */
export function historyList(sessions: readonly Session[], filter: HistoryFilter): Session[] {
  return sortByStartDescending(sessions.filter((session) => matches(session, filter)));
}

/** Quante sessioni mostra ogni filtro. */
export function historyCounts(sessions: readonly Session[]): Record<HistoryFilter, number> {
  const counts: Record<HistoryFilter, number> = { all: 0, completed: 0, partial: 0 };
  for (const session of sessions) {
    for (const filter of historyFilters) {
      counts[filter] += matches(session, filter) ? 1 : 0;
    }
  }
  return counts;
}

export interface HistoryTotals {
  sessions: number;
  /** Serie completate. */
  sets: number;
  /** Tempo di allenamento, pause escluse. */
  seconds: number;
}

export function historyTotals(sessions: readonly Session[]): HistoryTotals {
  return sessions.reduce(
    (totals, session) => ({
      sessions: totals.sessions + 1,
      sets: totals.sets + countCompletedSets(session),
      seconds: totals.seconds + session.elapsedSeconds,
    }),
    { sessions: 0, sets: 0, seconds: 0 },
  );
}

export interface HistoryMonth {
  /** "2026-12". */
  key: string;
  /** Primo giorno del mese, alle 00:00 locali. */
  month: Date;
  sessions: Session[];
}

/** Raggruppa per mese locale di inizio, mantenendo l'ordine ricevuto. */
export function groupByMonth(sessions: readonly Session[]): HistoryMonth[] {
  const months: HistoryMonth[] = [];
  for (const session of sessions) {
    const start = new Date(session.startedAt);
    const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
    const current = months.at(-1);
    if (current?.key === key) {
      current.sessions.push(session);
    } else {
      months.push({ key, month: new Date(start.getFullYear(), start.getMonth(), 1), sessions: [session] });
    }
  }
  return months;
}
