/** Riordino trascinando (specifica §6.4): i calcoli, separati dal DOM. */

/** Posizione e altezza di un elemento della lista all'inizio del trascinamento. */
export interface ItemBox {
  top: number;
  height: number;
}

/**
 * Dove finirebbe l'elemento `from` spostato in verticale di `offset` pixel: tanti posti
 * quanti sono gli altri elementi col centro sopra il centro di quello trascinato.
 */
export function reorderTarget(boxes: readonly ItemBox[], from: number, offset: number): number {
  const dragged = boxes[from];
  if (!dragged) {
    return from;
  }
  const center = dragged.top + dragged.height / 2 + offset;
  return boxes.filter((box, index) => index !== from && box.top + box.height / 2 < center).length;
}

/** Di quanto scorre l'elemento `index` per fare posto a quello portato da `from` a `to`, alto `slot`. */
export function reorderShift(index: number, from: number, to: number, slot: number): number {
  if (index === from) {
    return 0;
  }
  if (from < to && index > from && index <= to) {
    return -slot;
  }
  if (to < from && index >= to && index < from) {
    return slot;
  }
  return 0;
}
