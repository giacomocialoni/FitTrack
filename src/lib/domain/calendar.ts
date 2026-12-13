/**
 * Calendario del mese nella Home (specifica §6.2) e giorni di creatina (§6.9).
 * Una sessione appartiene al giorno locale in cui è iniziata.
 */
import { fromDateKey, toDateKey } from "./dates";
import { countsAsWorkout, isConcluded, sessionPercent } from "./sessions";
import type { PlanCategory, Session } from "./types";

/** Un mese del calendario; `month` va da 0 (gennaio) a 11 (dicembre), come in Date. */
export interface MonthRef {
  readonly year: number;
  readonly month: number;
}

export function monthOf(date: Date): MonthRef {
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function shiftMonth(ref: MonthRef, delta: number): MonthRef {
  return monthOf(new Date(ref.year, ref.month + delta, 1));
}

/** Negativo se `first` viene prima di `second`, zero se è lo stesso mese. */
export function compareMonths(first: MonthRef, second: MonthRef): number {
  return first.year * 12 + first.month - (second.year * 12 + second.month);
}

/** Settimane del mese da lunedì a domenica; null nelle caselle prima del primo giorno e dopo l'ultimo. */
export function monthWeeks(ref: MonthRef): (string | null)[][] {
  const leading = (new Date(ref.year, ref.month, 1).getDay() + 6) % 7;
  const length = new Date(ref.year, ref.month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= length; day += 1) {
    cells.push(toDateKey(new Date(ref.year, ref.month, day)));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const weeks: (string | null)[][] = [];
  for (let start = 0; start < cells.length; start += 7) {
    weeks.push(cells.slice(start, start + 7));
  }
  return weeks;
}

export interface CalendarData {
  sessions: readonly Session[];
  /** Giorni di creatina, AAAA-MM-GG. */
  creatine: readonly string[];
  /** Giorni di riposo programmati, con i numeri di Date.getDay(). */
  restDays: readonly number[];
}

/** I dati raccolti per giorno: si preparano una volta sola per tutti i giorni mostrati. */
export interface CalendarIndex {
  /** Sessioni concluse per giorno di inizio, in ordine di orario. */
  sessionsByDay: ReadonlyMap<string, readonly Session[]>;
  creatine: ReadonlySet<string>;
  restDays: ReadonlySet<number>;
}

export function indexCalendar(data: CalendarData): CalendarIndex {
  const sessionsByDay = new Map<string, Session[]>();
  for (const session of data.sessions) {
    if (!isConcluded(session)) {
      continue;
    }
    const key = toDateKey(new Date(session.startedAt));
    sessionsByDay.set(key, [...(sessionsByDay.get(key) ?? []), session]);
  }
  for (const list of sessionsByDay.values()) {
    list.sort(
      (first, second) =>
        Date.parse(first.startedAt) - Date.parse(second.startedAt) || first.id.localeCompare(second.id),
    );
  }
  return { sessionsByDay, creatine: new Set(data.creatine), restDays: new Set(data.restDays) };
}

export interface DayWorkout {
  category: PlanCategory;
  percent: number;
}

export interface CalendarDay {
  key: string;
  /** Sessioni concluse iniziate quel giorno, in ordine di orario. */
  sessions: readonly Session[];
  /** L'allenamento del giorno; con più sessioni, quella con la percentuale più alta. */
  workout: DayWorkout | null;
  creatine: boolean;
  /** Giorno di riposo programmato, solo se quel giorno non ci si è allenati. */
  restDay: boolean;
  today: boolean;
  future: boolean;
}

export function calendarDay(key: string, index: CalendarIndex, now: Date): CalendarDay {
  const sessions = index.sessionsByDay.get(key) ?? [];
  let best: Session | null = null;
  for (const session of sessions) {
    if (countsAsWorkout(session) && (best === null || sessionPercent(session) > sessionPercent(best))) {
      best = session;
    }
  }
  const todayKey = toDateKey(now);
  return {
    key,
    sessions,
    workout: best ? { category: best.planCategory, percent: sessionPercent(best) } : null,
    creatine: index.creatine.has(key),
    restDay: best === null && index.restDays.has(fromDateKey(key).getDay()),
    today: key === todayKey,
    future: key > todayKey,
  };
}

export interface MonthSummary {
  /** Allenamenti del mese (§7.1). */
  workouts: number;
  /** Percentuale media di quegli allenamenti, arrotondata; null se non ce ne sono. */
  averagePercent: number | null;
  creatineDays: number;
}

export interface CalendarMonth {
  ref: MonthRef;
  /** Settimane da lunedì a domenica; null nelle caselle fuori dal mese. */
  weeks: (CalendarDay | null)[][];
  summary: MonthSummary;
}

export function calendarMonth(ref: MonthRef, index: CalendarIndex, now: Date): CalendarMonth {
  const weeks = monthWeeks(ref).map((week) => week.map((key) => (key === null ? null : calendarDay(key, index, now))));
  let workouts = 0;
  let percentTotal = 0;
  let creatineDays = 0;
  for (const day of weeks.flat()) {
    if (!day) {
      continue;
    }
    for (const session of day.sessions) {
      if (countsAsWorkout(session)) {
        workouts += 1;
        percentTotal += sessionPercent(session);
      }
    }
    creatineDays += day.creatine ? 1 : 0;
  }
  return {
    ref,
    weeks,
    summary: {
      workouts,
      averagePercent: workouts === 0 ? null : Math.round(percentTotal / workouts),
      creatineDays,
    },
  };
}

/** Segna o toglie la creatina di un giorno: restano giorni unici, in ordine. */
export function withCreatineDay(dates: readonly string[], key: string, taken: boolean): string[] {
  const days = new Set(dates);
  if (taken) {
    days.add(key);
  } else {
    days.delete(key);
  }
  return [...days].sort();
}
