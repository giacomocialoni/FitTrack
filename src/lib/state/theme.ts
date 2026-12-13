/** Aspetto chiaro, scuro o automatico (specifica §5.6). */
import type { Appearance } from "../domain/types";

export type Theme = "light" | "dark";

/** Copia dell'aspetto letta da index.html prima del primo disegno (l'originale sta nell'archivio). */
export const appearanceHintKey = "fittrack-v2:appearance";

/** Colore della barra del browser: lo stesso fondo dello stile. */
export const themeColors: Record<Theme, string> = { dark: "#0C0D0F", light: "#F4F4F1" };

export function resolveTheme(appearance: Appearance, systemPrefersLight: boolean): Theme {
  return appearance === "light" || (appearance === "system" && systemPrefersLight) ? "light" : "dark";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColors[theme]);
}

export function storeAppearanceHint(appearance: Appearance): void {
  try {
    localStorage.setItem(appearanceHintKey, appearance);
  } catch {
    // Senza localStorage al prossimo avvio si parte dal tema scuro, poi arriva quello salvato.
  }
}
