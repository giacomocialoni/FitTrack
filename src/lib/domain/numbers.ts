/** Valori numerici riportati nei limiti (specifica §5). */
import { roundTo } from "./sessions";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampInteger(value: number, min: number, max: number): number {
  return clamp(Math.round(value), min, max);
}

/** Con al massimo due decimali, come i carichi. */
export function clampDecimal(value: number, min: number, max: number): number {
  return clamp(roundTo(value, 2), min, max);
}
