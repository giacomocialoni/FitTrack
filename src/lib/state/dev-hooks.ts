/**
 * Strumenti di sviluppo (backup demo, allenamento di prova, catalogo dei componenti).
 * main.ts li registra solo con `npm run dev`: nella build pubblicata non esistono.
 */
import type { Component } from "svelte";

export const devHooks: {
  settingsPanel: Component | null;
  componentsScreen: Component | null;
} = {
  settingsPanel: null,
  componentsScreen: null,
};
