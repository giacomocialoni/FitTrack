/**
 * Barra delle sezioni compatta (piano di lavoro §3): scorrendo in giù si rimpicciolisce,
 * risalendo torna intera. Resta intera vicino alla cima, in fondo alla pagina e nelle
 * pagine corte, dove non c'è spazio da guadagnare.
 */

export interface TabBarScroll {
  compact: boolean;
  /** Punto da cui si misura il prossimo cambio: il più alto raggiunto da intera, il più basso da compatta. */
  anchor: number;
}

/** Pixel di discesa che la rimpiccioliscono. */
const collapseDistance = 24;
/** Pixel di salita che la riaprono. */
const expandDistance = 12;
/** Fino a questa distanza dalla cima resta intera. */
const topZone = 80;
/** A questa distanza dal fondo torna intera. */
const bottomZone = 4;
/** Sotto questo scorrimento possibile la pagina è corta e la barra resta intera. */
const minScroll = 200;

/** Stato dopo uno scorrimento: y è la posizione attuale, maxY la massima possibile. */
export function nextTabBarState(state: TabBarScroll, { y, maxY }: { y: number; maxY: number }): TabBarScroll {
  if (maxY < minScroll || y <= topZone || y >= maxY - bottomZone) {
    return { compact: false, anchor: y };
  }
  if (state.compact) {
    return y < state.anchor - expandDistance
      ? { compact: false, anchor: y }
      : { compact: true, anchor: Math.max(state.anchor, y) };
  }
  return y > state.anchor + collapseDistance
    ? { compact: true, anchor: y }
    : { compact: false, anchor: Math.min(state.anchor, y) };
}
