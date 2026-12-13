/** Regole dello stepper numerico: passi, limiti e arrotondamenti senza errori di virgola mobile. */

export interface NumericRange {
  min: number;
  max: number;
  step: number;
  /** Cifre decimali ammesse. */
  decimals?: number;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clampValue(value: number, { min, max, decimals = 0 }: NumericRange): number {
  return Math.min(max, Math.max(min, round(value, decimals)));
}

/** Un passo in su (+1) o in giù (-1), restando nei limiti. */
export function stepValue(value: number, direction: 1 | -1, range: NumericRange): number {
  const decimals = Math.max(range.decimals ?? 0, decimalsOf(range.step));
  return clampValue(round(value + direction * range.step, decimals), { ...range, decimals });
}

function decimalsOf(value: number): number {
  const text = String(value);
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : text.length - dot - 1;
}
