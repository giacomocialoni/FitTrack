/**
 * Adesso, con la precisione del minuto, per le schermate che dipendono dal giorno e
 * dall'ora (saluto, settimana, calendario). Si aggiorna solo finché qualcuno lo legge,
 * e subito al ritorno in primo piano: un'app lasciata aperta di notte mostra il giorno giusto.
 */
import { createSubscriber } from "svelte/reactivity";

const tickMs = 30_000;

class MinuteClock {
  #subscribe = createSubscriber((update) => {
    const interval = setInterval(update, tickMs);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  });

  get now(): Date {
    this.#subscribe();
    return new Date();
  }
}

export const minuteClock = new MinuteClock();
