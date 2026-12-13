import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";
import { initPwa } from "./lib/pwa";
import { app } from "./lib/state/app.svelte";

const target = document.getElementById("app");
if (!target) {
  throw new Error("Elemento #app non trovato in index.html.");
}

// Gli strumenti di sviluppo esistono solo con `npm run dev`: nella build questo ramo sparisce.
const devTools = import.meta.env.DEV
  ? import("./dev/register").then((module) => module.registerDevTools())
  : Promise.resolve();

void devTools
  .catch((error: unknown) => console.error("Strumenti di sviluppo non caricati.", error))
  .then(() => mount(App, { target }));

// Un aggiornamento dell'app non interrompe mai un allenamento in corso (specifica §4).
initPwa({ isBusy: () => app.data.activeSession !== null });
