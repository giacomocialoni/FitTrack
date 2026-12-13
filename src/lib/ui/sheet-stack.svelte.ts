import { untrack } from "svelte";

/**
 * I fogli aperti, dal più basso al più alto.
 *
 * Un foglio è un <dialog> modale: sta sopra il resto della pagina e lo rende inerte.
 * I messaggi si mostrano dentro il foglio più in alto, per restare visibili e toccabili.
 */
class SheetStack {
  #items = $state.raw<readonly HTMLElement[]>([]);

  get top(): HTMLElement | null {
    return this.#items.at(-1) ?? null;
  }

  // Si chiamano dall'effetto che apre e chiude il foglio: leggere la pila senza tracciarla
  // evita che quell'effetto dipenda da ciò che scrive e riparta all'infinito.
  push(element: HTMLElement): void {
    const items = untrack(() => this.#items);
    this.#items = [...items.filter((item) => item !== element), element];
  }

  remove(element: HTMLElement): void {
    const items = untrack(() => this.#items);
    if (items.includes(element)) {
      this.#items = items.filter((item) => item !== element);
    }
  }
}

export type { SheetStack };

export function createSheetStack(): SheetStack {
  return new SheetStack();
}

export const sheetStack = createSheetStack();
