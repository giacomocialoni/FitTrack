import { svelte } from "@sveltejs/vite-plugin-svelte";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

// Colore di fondo dello stile "Sport scuro": usato da manifest e barra di stato.
const backgroundColor = "#0C0D0F";

export default defineConfig({
  // Percorsi relativi: l'app funziona anche nella sottocartella di GitHub Pages.
  base: "./",
  plugins: [
    svelte(),
    VitePWA({
      // Gli aggiornamenti si applicano quando l'app è inattiva (vedi src/lib/pwa.ts),
      // mai nel mezzo di un allenamento.
      registerType: "prompt",
      injectRegister: false,
      // Stesso nome del service worker della v1: l'app già installata si aggiorna da sola.
      filename: "service-worker.js",
      // Le icone sono già comprese in globPatterns: niente doppioni nella cache.
      includeManifestIcons: false,
      manifest: {
        name: "FitTrack — Diario di allenamento",
        short_name: "FitTrack",
        description: "Il tuo diario personale di allenamento.",
        lang: "it",
        // Niente "id": l'identità resta l'indirizzo di partenza, come nella v1.
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "portrait",
        background_color: backgroundColor,
        theme_color: backgroundColor,
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "icons/mark.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
      },
      workbox: {
        // App e immagini degli esercizi disponibili offline dopo il primo avvio.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2}"],
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
        // Passaggio dalla v1: prende il controllo subito ed elimina le vecchie cache.
        importScripts: ["sw-legacy-cleanup.js"],
      },
    }),
  ],
  test: {
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    environment: "node",
    // I test leggono i colori dello stile per verificarne il contrasto.
    css: { include: [/src\/lib\/ui\/theme\.css/] },
    // Fuso dell'utente: le regole su giorni e settimane si verificano in ora italiana.
    env: { TZ: "Europe/Rome" },
  },
});
