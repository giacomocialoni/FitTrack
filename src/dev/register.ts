/** Strumenti di sviluppo: caricati da main.ts solo con `npm run dev`. */
import { devHooks } from "../lib/state/dev-hooks";
import ComponentsScreen from "./ComponentsScreen.svelte";
import DevPanel from "./DevPanel.svelte";

export function registerDevTools(): void {
  devHooks.settingsPanel = DevPanel;
  devHooks.componentsScreen = ComponentsScreen;
}
