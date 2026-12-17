/**
 * Date di calendario e settimane, sempre nel fuso locale (specifica §5 e §7.1).
 *
 * Un "giorno di calendario" è una stringa AAAA-MM-GG: è così che si salvano
 * creatina e raggruppamento delle sessioni per giorno.
 */

const dateKeyPattern = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Giorno di calendario locale della data, nel formato AAAA-MM-GG. */
export function toDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Vero se il valore è un giorno di calendario esistente nel formato AAAA-MM-GG. */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  const match = dateKeyPattern.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** Mezzanotte locale del giorno della data. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Gli ultimi `days` giorni, oggi compreso, fino ad adesso: il periodo di un grafico. */
export function lastDays(days: number, now: Date): { from: number; to: number } {
  const start = startOfDay(now);
  start.setDate(start.getDate() - (days - 1));
  return { from: start.getTime(), to: now.getTime() };
}

/**
 * Numero progressivo del giorno di calendario locale. La differenza tra due giorni
 * è sempre un intero, anche attraverso il cambio dell'ora legale.
 */
export function dayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

/** Lunedì alle 00:00 locali della settimana che contiene la data. */
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date);
  const daysSinceMonday = (day.getDay() + 6) % 7;
  day.setDate(day.getDate() - daysSinceMonday);
  return day;
}

/** Mezzanotte locale del giorno AAAA-MM-GG. */
export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

/** Vero se il giorno AAAA-MM-GG viene dopo quello di `now`. */
export function isFutureDay(key: string, now: Date): boolean {
  return key > toDateKey(now);
}

/** Data e ora locali per i campi data e ora del browser: "2026-12-13T09:05". */
export function toDateTimeInput(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${toDateKey(date)}T${hours}:${minutes}`;
}

const dateTimeInputPattern = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

/** Valore di un campo data e ora del browser → istante in ora locale; null se non si legge. */
export function parseDateTimeInput(value: string): Date | null {
  const match = dateTimeInputPattern.exec(value.trim());
  if (!match || !isDateKey(match[1])) {
    return null;
  }
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  const seconds = Number(match[4] ?? 0);
  if (hours > 23 || minutes > 59 || seconds > 59) {
    return null;
  }
  const date = fromDateKey(match[1] ?? "");
  date.setHours(hours, minutes, seconds, 0);
  return date;
}
