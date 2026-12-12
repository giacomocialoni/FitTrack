import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";
import { initPwa } from "./lib/pwa";

const target = document.getElementById("app");
if (!target) {
  throw new Error("Elemento #app non trovato in index.html.");
}

mount(App, { target });

// Finché non esiste l'allenamento in corso (Fase 3), l'app non è mai "occupata".
initPwa({ isBusy: () => false });
