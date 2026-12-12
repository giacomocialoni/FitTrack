const cacheName = "fittrack-shell-v50";
const appFiles = [
  "./",
  "./index.html",
  "./styles.css?v=23",
  "./app.js?v=35",
  "./data-transfer.js?v=12",
  "./progress.js?v=5",
  "./recovery.js?v=4",
  "./plan-manager.js?v=16",
  "./workout-session.js?v=17",
  "./dashboard.js?v=13",
  "./workout-icons.js?v=4",
  "./home.js?v=1",
  "./assets/workout-icons.svg?v=4",
  "./exercise-data.js",
  "./manifest.webmanifest",
  "./assets/mark.svg",
  "./assets/exercise-diagrams.svg",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/repdb/db-bench-press-start.webp",
  "./assets/repdb/db-bench-press-peak.webp",
  "./assets/repdb/incline-db-press-start.webp",
  "./assets/repdb/incline-db-press-peak.webp",
  "./assets/repdb/bench-press-start.webp",
  "./assets/repdb/bench-press-peak.webp",
  "./assets/repdb/incline-bench-press-start.webp",
  "./assets/repdb/incline-bench-press-peak.webp",
  "./assets/repdb/db-fly-start.webp",
  "./assets/repdb/db-fly-peak.webp",
  "./assets/repdb/push-up-start.webp",
  "./assets/repdb/push-up-peak.webp",
  "./assets/repdb/chin-ups-start.webp",
  "./assets/repdb/chin-ups-peak.webp",
  "./assets/repdb/barbell-row-start.webp",
  "./assets/repdb/barbell-row-peak.webp",
  "./assets/repdb/single-arm-db-row-start.webp",
  "./assets/repdb/single-arm-db-row-peak.webp",
  "./assets/repdb/lateral-raise-start.webp",
  "./assets/repdb/lateral-raise-peak.webp",
  "./assets/repdb/barbell-curl-start.webp",
  "./assets/repdb/barbell-curl-peak.webp",
  "./assets/repdb/close-grip-push-ups-start.webp",
  "./assets/repdb/close-grip-push-ups-peak.webp",
  "./assets/repdb/plank-main.webp",
  "./assets/repdb/dead-bug-start.webp",
  "./assets/repdb/dead-bug-peak.webp",
  "./assets/repdb/hanging-knee-raise-start.webp",
  "./assets/repdb/hanging-knee-raise-peak.webp",
  "./assets/repdb/bodyweight-squat-start.webp",
  "./assets/repdb/bodyweight-squat-peak.webp",
  "./assets/repdb/romanian-deadlift-start.webp",
  "./assets/repdb/romanian-deadlift-peak.webp",
  "./assets/repdb/deadlift-start.webp",
  "./assets/repdb/deadlift-peak.webp",
  "./assets/repdb/bodyweight-reverse-lunge-start.webp",
  "./assets/repdb/bodyweight-reverse-lunge-peak.webp",
  "./assets/repdb/sumo-squat-start.webp",
  "./assets/repdb/sumo-squat-peak.webp",
  "./assets/repdb/arnold-press-start.webp",
  "./assets/repdb/arnold-press-peak.webp",
  "./assets/repdb/hammer-curl-start.webp",
  "./assets/repdb/hammer-curl-peak.webp",
  "./assets/repdb/db-pullover-start.webp",
  "./assets/repdb/db-pullover-peak.webp",
  "./assets/repdb/single-leg-romanian-deadlift-start.webp",
  "./assets/repdb/single-leg-romanian-deadlift-peak.webp",
  "./assets/repdb/glute-bridge-start.webp",
  "./assets/repdb/glute-bridge-peak.webp",
  "./assets/repdb/bodyweight-calf-raise-start.webp",
  "./assets/repdb/bodyweight-calf-raise-peak.webp",
  "./assets/repdb/single-leg-calf-raise-start.webp",
  "./assets/repdb/single-leg-calf-raise-peak.webp",
  "./assets/repdb/pull-up-start.webp",
  "./assets/repdb/pull-up-peak.webp",
  "./assets/repdb/dumbbell-shoulder-press-start.webp",
  "./assets/repdb/dumbbell-shoulder-press-peak.webp",
  "./assets/repdb/rear-delt-fly-start.webp",
  "./assets/repdb/rear-delt-fly-peak.webp",
  "./assets/repdb/bicep-curl-start.webp",
  "./assets/repdb/bicep-curl-peak.webp",
  "./assets/repdb/overhead-tricep-extension-start.webp",
  "./assets/repdb/overhead-tricep-extension-peak.webp",
  "./assets/repdb/bulgarian-split-squat-start.webp",
  "./assets/repdb/bulgarian-split-squat-peak.webp",
  "./assets/repdb/dumbbell-hip-thrust-start.webp",
  "./assets/repdb/dumbbell-hip-thrust-peak.webp",
  "./assets/repdb/incline-treadmill-walk-main.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) => cache.addAll(appFiles)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name.startsWith("fittrack-shell-") && name !== cacheName)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const responseCopy = response.clone();
            event.waitUntil(
              caches.open(cacheName).then((cache) => cache.put(request, responseCopy)),
            );
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          return cachedPage ?? caches.match("./index.html");
        }),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => cachedResponse ?? fetch(request)),
  );
});
