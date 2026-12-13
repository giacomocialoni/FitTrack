/** Formati italiani per numeri, durate e date (specifica §2). */

const locale = "it-IT";
const numberFormats = new Map<number, Intl.NumberFormat>();

/** Numero con la virgola decimale, al massimo `maximumFractionDigits` cifre dopo la virgola. */
export function formatNumber(value: number, maximumFractionDigits = 1): string {
  let format = numberFormats.get(maximumFractionDigits);
  if (!format) {
    format = new Intl.NumberFormat(locale, { maximumFractionDigits });
    numberFormats.set(maximumFractionDigits, format);
  }
  return format.format(value);
}

export function formatKg(value: number): string {
  return `${formatNumber(value, 2)} kg`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Tempo da cronometro: "4:05", oppure "1:04:05" da un'ora in su. */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

/** Durata a parole: "45 s", "1 min 30 s", "20 min", "1 h 5 min". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) {
    return `${seconds} s`;
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  }
  const rest = seconds % 60;
  return rest > 0 ? `${minutes} min ${rest} s` : `${minutes} min`;
}

/** Durata di un allenamento: al minuto da un minuto in su ("52 min", "1 h 5 min"), altrimenti "45 s". */
export function formatWorkoutDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return seconds < 60 ? formatDuration(seconds) : formatDuration(Math.round(seconds / 60) * 60);
}

export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

const longDate = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
const longDateWithYear = new Intl.DateTimeFormat(locale, {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "domenica 13 dicembre"; con l'anno se non è quello di `now`. */
export function formatLongDate(date: Date, now = new Date()): string {
  return (date.getFullYear() === now.getFullYear() ? longDate : longDateWithYear).format(date);
}

const shortDate = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
const shortDateWithYear = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });

/** "5 dic"; con l'anno se non è quello di `now`. */
export function formatShortDate(date: Date, now = new Date()): string {
  return (date.getFullYear() === now.getFullYear() ? shortDate : shortDateWithYear).format(date);
}

/** Testo scritto dall'utente → numero. Accetta la virgola decimale; null se non è un numero. */
export function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(/\s+/g, "").replace(",", ".");
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** "1:30" oppure "90" → secondi; null se non si legge. */
export function parseClock(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) {
    return null;
  }
  const numbers = parts.map(Number);
  if (numbers.slice(1).some((value) => value >= 60)) {
    return null;
  }
  return numbers.reduce((total, value) => total * 60 + value, 0);
}

/** Il separatore tra due parti: il punto resta attaccato alla parte prima, mai a inizio riga. */
export const partSeparator = "\u00a0· ";

/**
 * "5 esercizi · 15 serie · circa 35 min": ogni parte resta su una riga
 * (spazi non separabili), si va a capo solo dopo un punto.
 */
export function joinParts(parts: readonly string[]): string {
  return parts.map((part) => part.replaceAll(" ", "\u00a0")).join(partSeparator);
}
