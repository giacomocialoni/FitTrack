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
