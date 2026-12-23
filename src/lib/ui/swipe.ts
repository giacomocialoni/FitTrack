/**
 * Swipe orizzontale: mese del calendario ed esercizio dell'allenamento.
 *
 * L'elemento che riceve questi gestori deve avere `touch-action: pan-y`: così lo
 * scorrimento verticale resta quello della pagina.
 */

/** Verso dove si va: 1 al successivo (dito verso sinistra), -1 al precedente. */
export type SwipeStep = -1 | 1;

const minDistance = 48;

/** Lo swipe vale se è abbastanza lungo e più orizzontale che verticale; altrimenti null. */
export function swipeStep(dx: number, dy: number): SwipeStep | null {
  if (Math.abs(dx) < minDistance || Math.abs(dx) <= 1.5 * Math.abs(dy)) {
    return null;
  }
  return dx < 0 ? 1 : -1;
}

/** Gestori da distribuire sull'elemento: `<div {...swipeHandlers(vai)}>`. */
export function swipeHandlers(onswipe: (step: SwipeStep) => void) {
  let start: { id: number; x: number; y: number } | null = null;
  let swiped = false;

  return {
    onpointerdown(event: PointerEvent): void {
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
      swiped = false;
    },
    onpointerup(event: PointerEvent): void {
      if (start?.id !== event.pointerId) {
        return;
      }
      const step = swipeStep(event.clientX - start.x, event.clientY - start.y);
      start = null;
      if (step !== null) {
        swiped = true;
        onswipe(step);
      }
    },
    onpointercancel(): void {
      start = null;
    },
    /** Il tocco che chiude uno swipe non deve anche premere ciò che c'è sotto. Dalla tastiera (detail 0) sì. */
    onclickcapture(event: MouseEvent): void {
      if (swiped && event.detail > 0) {
        event.preventDefault();
        event.stopPropagation();
      }
      swiped = false;
    },
  };
}
