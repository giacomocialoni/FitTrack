/** Giorni di riposo (specifica §6.10): numeri di Date.getDay(), 0 = domenica … 6 = sabato. */

/** La settimana come la mostra l'app: da lunedì a domenica. */
export const weekOrder = [1, 2, 3, 4, 5, 6, 0] as const;

/** Aggiunge o toglie un giorno; il risultato è senza doppioni e in ordine da lunedì. */
export function setRestDay(days: readonly number[], day: number, rest: boolean): number[] {
  const chosen = new Set(days.filter((item) => item !== day));
  if (rest) {
    chosen.add(day);
  }
  return weekOrder.filter((item) => chosen.has(item));
}
