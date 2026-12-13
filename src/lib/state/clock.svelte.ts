/**
 * Orologio condiviso per timer e conti alla rovescia. Scorre solo finché qualcuno lo
 * legge (per esempio il richiamo dell'allenamento): altrimenti non consuma batteria.
 */
import { createSubscriber } from "svelte/reactivity";

/** Quattro aggiornamenti al secondo: abbastanza per non vedere i secondi "saltare". */
const tickMs = 250;

class Clock {
  #subscribe = createSubscriber((update) => {
    const interval = setInterval(update, tickMs);
    // Al ritorno in primo piano il tempo è subito giusto, senza aspettare il giro successivo.
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  });

  /** Istante attuale in millisecondi. */
  get now(): number {
    this.#subscribe();
    return Date.now();
  }
}

export const clock = new Clock();
