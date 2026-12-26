/** Preferenze di sistema sul movimento e momento in cui farlo partire, per le animazioni in JavaScript. */
import type { Attachment } from "svelte/attachments";
import { MediaQuery } from "svelte/reactivity";

export const reducedMotion = new MediaQuery("(prefers-reduced-motion: reduce)", false);

/** Quanto dura un numero che sale: come --duration-draw in theme.css, perché va insieme ad anelli e barre. */
export const drawMs = 600;

/** Durata di una transizione: zero con "Riduci movimento" attivo. */
export function motion(milliseconds: number): number {
  return reducedMotion.current ? 0 : milliseconds;
}

/** Parte visibile dell'elemento da cui lo si considera arrivato sullo schermo. */
const seenRatio = 0.3;

/**
 * Avvisa la prima volta che l'elemento arriva sullo schermo: numeri e barre più in basso si animano
 * quando ci si arriva scorrendo, non prima. Con "Riduci movimento" avvisa subito.
 */
export function whenSeen(onseen: () => void): Attachment<Element> {
  return (node) => {
    if (reducedMotion.current) {
      onseen();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= seenRatio)) {
          observer.disconnect();
          onseen();
        }
      },
      // In fondo allo schermo la barra delle sezioni copre la pagina: lì non si vede ancora nulla.
      { rootMargin: "0px 0px -72px 0px", threshold: seenRatio },
    );
    observer.observe(node);
    return () => observer.disconnect();
  };
}
