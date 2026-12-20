/**
 * Barra delle sezioni intera o compatta, condivisa tra la barra e il richiamo dell'allenamento
 * che la segue. La regola sta in layout/tabbar-scroll.ts.
 */
import { nextTabBarState, type TabBarScroll } from "../layout/tabbar-scroll";

class TabBarState {
  /** Rimpicciolita mentre si scorre in giù: solo icone, più bassa e più stretta. */
  compact = $state(false);

  /** Null subito dopo un cambio di schermata: la prima posizione fa solo da riferimento. */
  #scroll: TabBarScroll | null = null;

  /** Nuova posizione della pagina: y è lo scorrimento attuale, maxY il massimo possibile. */
  scrolled(y: number, maxY: number): void {
    // Così il ripristino della posizione con cui si torna a una sezione non la rimpicciolisce.
    this.#scroll = this.#scroll ? nextTabBarState(this.#scroll, { y, maxY }) : { compact: false, anchor: y };
    this.compact = this.#scroll.compact;
  }

  /** Torna intera, per esempio cambiando schermata. */
  reset(): void {
    this.#scroll = null;
    this.compact = false;
  }
}

export const tabBar = new TabBarState();
