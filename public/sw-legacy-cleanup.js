// Importato dal service worker della v2 (vedi vite.config.ts → workbox.importScripts).
//
// Sull'iPhone la v1 ha registrato "service-worker.js" e conserva l'app nelle cache
// "fittrack-shell-*". Se le trova, la v2 non aspetta che l'utente chiuda l'app:
// prende subito il controllo ed elimina le vecchie cache. I dati salvati non sono
// nelle cache e non vengono toccati.
const legacyCachePrefix = "fittrack-shell-";

async function findLegacyCaches() {
  const keys = await caches.keys();
  return keys.filter((key) => key.startsWith(legacyCachePrefix));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    findLegacyCaches().then((legacyCaches) => {
      if (legacyCaches.length > 0) {
        return self.skipWaiting();
      }
      return undefined;
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    findLegacyCaches().then(async (legacyCaches) => {
      if (legacyCaches.length === 0) {
        return;
      }
      await Promise.all(legacyCaches.map((key) => caches.delete(key)));
      await self.clients.claim();
    }),
  );
});
