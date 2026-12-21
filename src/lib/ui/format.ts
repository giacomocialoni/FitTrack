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

const weightFormat = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Numero del peso corporeo, sempre con una cifra decimale: "78,0". */
export function formatWeightValue(value: number): string {
  return weightFormat.format(value);
}

/** Peso corporeo con l'unità: "78,0 kg". */
export function formatWeight(value: number): string {
  return `${formatWeightValue(value)} kg`;
}

/** Variazione del peso con il segno: "+0,3 kg", "−0,2 kg"; "stabile" se arrotondata è zero (§6.8). */
export function formatWeightChange(value: number): string {
  // Si arrotonda il valore assoluto: −0,25 e +0,25 diventano entrambi 0,3.
  const magnitude = Math.round(Math.abs(value) * 10) / 10;
  if (magnitude === 0) {
    return "stabile";
  }
  return `${value > 0 ? "+" : "\u2212"}${formatWeight(magnitude)}`;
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

/** Tempo totale dello storico: "52 min", "9 h 45 min"; oltre le 10 ore solo le ore, "152 h" (§6.3). */
export function formatTotalTime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return seconds > 10 * 3600 ? `${formatNumber(Math.round(seconds / 3600), 0)} h` : formatWorkoutDuration(seconds);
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

const elidedArticles = { il: "l'", del: "dell'", al: "all'" } as const;

/** L'articolo davanti a una data: "il 7 dic", ma "l'8 dic" e "dell'11 dic". */
export function withArticle(article: keyof typeof elidedArticles, date: string): string {
  return /^(8|11)(?!\d)/.test(date) ? `${elidedArticles[article]}${date}` : `${article} ${date}`;
}

const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });

/** Ora locale: "07:05". */
export function formatTime(date: Date): string {
  return time.format(date);
}

const monthYear = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });

/** "Dicembre 2026". */
export function formatMonthYear(date: Date): string {
  return capitalize(monthYear.format(date));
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
 * (spazi non separabili), si va a capo solo dopo un punto. Le parti vuote si saltano.
 */
export function joinParts(parts: readonly string[]): string {
  return parts
    .filter((part) => part !== "")
    .map((part) => part.replaceAll(" ", "\u00a0"))
    .join(partSeparator);
}
