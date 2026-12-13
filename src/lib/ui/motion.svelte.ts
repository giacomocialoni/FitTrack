/** Preferenze di sistema sul movimento, per le transizioni scritte in JavaScript. */
import { MediaQuery } from "svelte/reactivity";

export const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)", false);

/** Durata di una transizione: zero con "Riduci movimento" attivo. */
export function motion(milliseconds: number): number {
  return reducedMotion.current ? 0 : milliseconds;
}
