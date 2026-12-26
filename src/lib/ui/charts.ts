/** Dati e scale dei grafici: tacche con valori "tondi" e posizioni. */
import { withArticle } from "./format";

export interface BarDatum {
  key: string;
  /** Nome completo, per VoiceOver e per il valore in evidenza. */
  label: string;
  /** Etichetta corta sotto la colonna; vuota per non mostrarla. */
  axisLabel?: string;
  value: number;
  /** La colonna in evidenza, per esempio la settimana in corso. */
  highlight?: boolean;
}

export interface RankDatum {
  key: string;
  label: string;
  value: number;
}

export interface TimePoint {
  /** Istante in millisecondi. */
  t: number;
  value: number;
}

/** Una fascia del grafico a linee: una misura con la sua scala. Più fasce condividono le date. */
export interface ChartBand {
  /** Cosa misura, con l'unità: "Carico (kg)". Sopra la fascia quando ce n'è più d'una; colonna della tabella per VoiceOver. */
  name: string;
  /** I punti del periodo, in ordine di tempo: si disegnano solo quelli registrati. */
  points: readonly TimePoint[];
  /** L'ultimo punto prima del periodo: la linea entra dal bordo sinistro venendo da lì. */
  before?: TimePoint | null;
  /** Il valore con l'unità: "80,1 kg". */
  formatValue: (value: number) => string;
  /** Il numero delle tacche, senza unità: "80". */
  formatTick?: (value: number) => string;
  /** Ampiezza minima della scala, nell'unità dei valori. */
  minSpan?: number;
  /** Valore sotto cui la scala non scende, come lo zero per carichi e ripetizioni. */
  floor?: number;
}

/** Il passo "tondo" (1, 2 o 5 per una potenza di dieci) più piccolo non minore di `raw`. */
export function niceStep(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) {
    return 1;
  }
  const base = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / base;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * base;
}

function decimalsOf(step: number): number {
  return Math.max(0, -Math.floor(Math.log10(step)));
}

function steps(start: number, end: number, step: number): number[] {
  const decimals = decimalsOf(step);
  const ticks: number[] = [];
  for (let index = 0; start + index * step <= end + step / 2; index++) {
    ticks.push(Number((start + index * step).toFixed(decimals)));
  }
  return ticks;
}

/** Tacche da zero fino a coprire `max`, in circa `count` intervalli. */
export function zeroBasedTicks(max: number, count = 3, minStep = 1): number[] {
  const step = Math.max(minStep, niceStep(max / count));
  const top = Math.max(step, Math.ceil(max / step) * step);
  return steps(0, top, step);
}

export interface RangeOptions {
  /** Ampiezza minima della scala: così le piccole oscillazioni restano piccole. */
  minSpan?: number;
  /** Valore sotto cui la scala non scende. */
  floor?: number;
  /** Intervalli tra le tacche, all'incirca. */
  count?: number;
}

/**
 * Tacche per valori lontani dallo zero, come il peso corporeo. La scala copre almeno
 * `minSpan`, centrata sui valori, che stanno sempre tra la prima e l'ultima tacca.
 */
export function rangeTicks(min: number, max: number, { minSpan = 0, floor = -Infinity, count = 3 }: RangeOptions = {}): number[] {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  // Un valore solo e nessuna ampiezza minima: un margine di ±2%, almeno ±1.
  const span = Math.max(minSpan, high - low > 1e-9 ? high - low : Math.max(2, Math.abs(low) * 0.04));
  const start = Math.max(floor, (low + high - span) / 2);
  const step = niceStep(span / count);
  const first = Math.min(Math.round(start / step) * step, Math.floor(low / step + 1e-9) * step);
  const last = Math.max(first + Math.ceil(span / step - 1e-9) * step, Math.ceil(high / step - 1e-9) * step);
  return steps(first, last, step);
}

/** I punti da `from` in poi e l'ultimo prima, da cui la linea entra dal bordo sinistro. I punti sono in ordine di tempo. */
export function windowPoints<T extends TimePoint>(points: readonly T[], from: number): { points: T[]; before: T | null } {
  const index = points.findIndex((point) => point.t >= from);
  const start = index === -1 ? points.length : index;
  return { points: points.slice(start), before: points[start - 1] ?? null };
}

/** Un punto del disegno: in pixel, oppure tempo e valore. */
export interface PlotPoint {
  x: number;
  y: number;
}

/** Un tratto della curva tra due punti: inizio, due punti di controllo e fine. */
type Cubic = readonly [PlotPoint, PlotPoint, PlotPoint, PlotPoint];

function secant(start: PlotPoint, end: PlotPoint): number {
  return end.x > start.x ? (end.y - start.y) / (end.x - start.x) : 0;
}

/**
 * Pendenze della curva nei punti, col metodo di Steffen (lo stesso di `curveMonotoneX` di d3):
 * tra due punti la curva va dall'uno all'altro senza salire o scendere oltre, quindi
 * non mostra picchi che le misure non hanno.
 */
function monotoneSlopes(points: readonly PlotPoint[]): number[] {
  const secants = points.slice(1).map((end, index) => secant(points[index] as PlotPoint, end));
  if (secants.length === 1) {
    return [secants[0] as number, secants[0] as number];
  }
  const slopes = points.map((point, index) => {
    const previous = points[index - 1];
    const next = points[index + 1];
    if (!previous || !next) {
      return 0;
    }
    const before = secants[index - 1] as number;
    const after = secants[index] as number;
    const left = point.x - previous.x;
    const right = next.x - point.x;
    const mean = left + right > 0 ? (before * right + after * left) / (left + right) : 0;
    return (Math.sign(before) + Math.sign(after)) * Math.min(Math.abs(before), Math.abs(after), Math.abs(mean) / 2);
  });
  if (slopes.length > 2) {
    slopes[0] = (3 * (secants[0] as number) - (slopes[1] as number)) / 2;
    slopes[slopes.length - 1] = (3 * (secants.at(-1) as number) - (slopes.at(-2) as number)) / 2;
  }
  return slopes;
}

function cubics(points: readonly PlotPoint[]): Cubic[] {
  const slopes = monotoneSlopes(points);
  return points.slice(1).map((end, index) => {
    const start = points[index] as PlotPoint;
    const third = (end.x - start.x) / 3;
    return [
      start,
      { x: start.x + third, y: start.y + third * (slopes[index] as number) },
      { x: end.x - third, y: end.y - third * (slopes[index + 1] as number) },
      end,
    ] as const;
  });
}

function mix(start: PlotPoint, end: PlotPoint, amount: number): PlotPoint {
  return { x: start.x + (end.x - start.x) * amount, y: start.y + (end.y - start.y) * amount };
}

/** La parte di un tratto da `amount` (tra 0 e 1) in poi, con l'algoritmo di de Casteljau. */
function cubicFrom([start, control1, control2, end]: Cubic, amount: number): Cubic {
  const a = mix(start, control1, amount);
  const b = mix(control1, control2, amount);
  const c = mix(control2, end, amount);
  const d = mix(a, b, amount);
  const e = mix(b, c, amount);
  return [mix(d, e, amount), e, c, end];
}

/** Dove il tratto incontra la verticale `x`: i punti di controllo sono equidistanti in orizzontale, quindi x cresce in modo lineare. */
function amountAt([start, , , end]: Cubic, x: number): number {
  return end.x > start.x ? Math.min(1, Math.max(0, (x - start.x) / (end.x - start.x))) : 0;
}

/** Il valore della curva morbida in `x`; null fuori dai punti. */
export function curveValueAt(points: readonly PlotPoint[], x: number): number | null {
  const cubic = cubics(points).find(([start, , , end]) => start.x <= x && x <= end.x);
  if (cubic) {
    return cubicFrom(cubic, amountAt(cubic, x))[0].y;
  }
  const only = points.length === 1 ? points[0] : undefined;
  return only?.x === x ? only.y : null;
}

/**
 * Il percorso SVG della curva morbida che passa per ogni punto. La parte a sinistra
 * della verticale `left` non si disegna: la linea entra dal bordo.
 */
export function smoothPath(points: readonly PlotPoint[], left = -Infinity): string {
  const format = ({ x, y }: PlotPoint) => `${x.toFixed(1)},${y.toFixed(1)}`;
  let path = "";
  for (const cubic of cubics(points)) {
    if (cubic[3].x <= left) {
      continue;
    }
    const [start, control1, control2, end] = cubic[0].x < left ? cubicFrom(cubic, amountAt(cubic, left)) : cubic;
    path += `${path === "" ? `M${format(start)}` : ""}C${format(control1)} ${format(control2)} ${format(end)}`;
  }
  return path;
}

/**
 * Quando la linea, disegnandosi da `start` a `end`, arriva all'ascissa `x`: da 0 (subito) a 1 (alla
 * fine). Segue --ease-draw dello stile, che parte veloce e rallenta: a metà del tempo è già all'87,5%.
 */
export function drawnAt(x: number, start: number, end: number): number {
  const fraction = end > start ? Math.min(1, Math.max(0, (x - start) / (end - start))) : 0;
  return 1 - Math.cbrt(1 - fraction);
}

/** Una serie a parole, per VoiceOver: dal primo all'ultimo valore, minimo, massimo e il valore prima del periodo. */
export function describeSeries(
  points: readonly TimePoint[],
  before: TimePoint | null,
  formatValue: (value: number) => string,
  formatDate: (time: number) => string,
): string {
  const first = points[0];
  const last = points.at(-1);
  const at = (point: TimePoint) => `${formatValue(point.value)} ${withArticle("il", formatDate(point.t))}`;
  if (!first || !last) {
    return before ? `nessun dato nel periodo; l'ultimo, ${at(before)}` : "nessun dato";
  }
  const previous = before ? `; prima del periodo, ${at(before)}` : "";
  if (points.length === 1) {
    return `${at(first)}${previous}`;
  }
  const values = points.map((point) => point.value);
  return `da ${at(first)} a ${at(last)}; minimo ${formatValue(Math.min(...values))}, massimo ${formatValue(Math.max(...values))}${previous}`;
}

/** Posizione di `value` sull'intervallo [from, to] riportata su [start, end]. */
export function scaleLinear(value: number, [from, to]: readonly [number, number], [start, end]: readonly [number, number]): number {
  if (to === from) {
    return (start + end) / 2;
  }
  return start + ((value - from) / (to - from)) * (end - start);
}

/** Indice del punto con l'ascissa più vicina a `x` (le ascisse sono in ordine). */
export function nearestIndex(xs: readonly number[], x: number): number {
  let low = 0;
  let high = xs.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((xs[middle] as number) < x) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return Math.abs((xs[low] as number) - x) <= Math.abs((xs[high] as number) - x) ? low : high;
}
