/**
 * Navigazione (piano di lavoro §2 e §4).
 * - Le tre sezioni stanno sempre al primo livello della cronologia: passare dall'una
 *   all'altra non accumula voci da ripercorrere col tasto Indietro.
 * - Impostazioni, allenamento, catalogo ed editor delle schede si aprono sopra la sezione corrente.
 * - Ogni sezione ricorda fin dove era stata scorsa.
 */
import { tick } from "svelte";
import { reducedMotion } from "../ui/motion.svelte";
import { isTab, parseRoute, type Route, routePath, type TabName, tabStep } from "./routes";

interface HistoryEntry {
  depth: number;
}

function depthOf(state: unknown): number | null {
  const depth = (state as Partial<HistoryEntry> | null)?.depth;
  return typeof depth === "number" && Number.isInteger(depth) && depth >= 0 ? depth : null;
}

function hashOf(route: Route): string {
  return `#${routePath(route)}`;
}

const options = { dev: import.meta.env.DEV };

class Router {
  route = $state.raw<Route>({ name: "home" });
  /** Sezione evidenziata nella barra in basso: resta quella di partenza anche nelle Impostazioni. */
  tab = $state<TabName>("home");

  #depth = 0;
  #step: -1 | 0 | 1 = 0;
  #scroll = new Map<TabName, number>();
  /** Sezione da aprire appena la cronologia è tornata al primo livello. */
  #pendingTab: TabName | null = null;

  /**
   * Direzione dell'ultimo cambio di schermata: 1 o -1 tra due sezioni, nell'ordine della barra,
   * 0 negli altri casi. La usa la transizione tra le schermate.
   */
  get step(): -1 | 0 | 1 {
    return this.#step;
  }

  /** Legge l'indirizzo iniziale e ascolta i tasti Avanti e Indietro. Restituisce la funzione per smettere. */
  start(): () => void {
    history.scrollRestoration = "manual";
    const route = parseRoute(location.hash, options) ?? { name: "home" };
    this.#depth = depthOf(history.state) ?? 0;
    history.replaceState({ depth: this.#depth } satisfies HistoryEntry, "", hashOf(route));
    this.#show(route);

    const onPopState = (event: PopStateEvent) => this.#handlePop(event.state);
    // Indirizzo modificato a mano: il browser crea una voce senza il nostro stato.
    const onHashChange = () => {
      if (depthOf(history.state) === null) {
        this.#handleTypedAddress();
      }
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", onHashChange);
    };
  }

  navigate(route: Route): void {
    if (isTab(route.name)) {
      this.#openTab(route.name);
      return;
    }
    if (routePath(route) === routePath(this.route)) {
      return;
    }
    this.#rememberScroll();
    this.#depth += 1;
    history.pushState({ depth: this.#depth } satisfies HistoryEntry, "", hashOf(route));
    this.#show(route);
  }

  /** Torna indietro; se non c'è nulla prima (app appena aperta), va alla sezione corrente. */
  back(): void {
    if (this.#depth > 0) {
      history.back();
      return;
    }
    const route: Route = { name: this.tab };
    history.replaceState({ depth: 0 } satisfies HistoryEntry, "", hashOf(route));
    this.#show(route);
  }

  #openTab(tab: TabName): void {
    if (this.route.name === tab) {
      // Toccare la sezione in cui si è già riporta in cima.
      window.scrollTo({ top: 0, behavior: reducedMotion.current ? "auto" : "smooth" });
      return;
    }
    this.#rememberScroll();
    if (this.#depth > 0) {
      this.#pendingTab = tab;
      history.go(-this.#depth);
      return;
    }
    const route: Route = { name: tab };
    history.replaceState({ depth: 0 } satisfies HistoryEntry, "", hashOf(route));
    this.#show(route);
  }

  #handlePop(state: unknown): void {
    this.#depth = depthOf(state) ?? 0;
    this.#rememberScroll();
    const pending = this.#pendingTab;
    if (pending) {
      this.#pendingTab = null;
      const route: Route = { name: pending };
      history.replaceState({ depth: this.#depth } satisfies HistoryEntry, "", hashOf(route));
      this.#show(route);
      return;
    }
    this.#show(parseRoute(location.hash, options) ?? { name: this.tab });
  }

  #handleTypedAddress(): void {
    this.#rememberScroll();
    this.#depth += 1;
    const route = parseRoute(location.hash, options) ?? { name: this.tab };
    history.replaceState({ depth: this.#depth } satisfies HistoryEntry, "", hashOf(route));
    this.#show(route);
  }

  #show(route: Route): void {
    this.#step = tabStep(this.route, route);
    this.route = route;
    if (isTab(route.name)) {
      this.tab = route.name;
    }
    const top = isTab(route.name) ? (this.#scroll.get(route.name) ?? 0) : 0;
    void tick().then(() => window.scrollTo(0, top));
  }

  #rememberScroll(): void {
    if (isTab(this.route.name)) {
      this.#scroll.set(this.route.name, window.scrollY);
    }
  }
}

export const router = new Router();
