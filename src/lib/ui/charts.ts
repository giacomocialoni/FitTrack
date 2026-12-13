/** Dati e scale dei grafici: tacche con valori "tondi" e posizioni. */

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

/** Tacche per valori lontani dallo zero, come il peso corporeo. */
export function rangeTicks(min: number, max: number, count = 3): number[] {
  let low = Math.min(min, max);
  let high = Math.max(min, max);
  if (high - low < 1e-9) {
    const padding = Math.max(1, Math.abs(low) * 0.02);
    low -= padding;
    high += padding;
  }
  const step = niceStep((high - low) / count);
  return steps(Math.floor(low / step) * step, Math.ceil(high / step) * step, step);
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
