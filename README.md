# FitTrack

FitTrack is a mobile-first PWA with a dark visual theme, four navigable sections, a monthly calendar dashboard, and an offline-cached app shell. The app includes a searchable, muscle-group-filtered catalog of 35 home-equipment exercises with locally bundled RepDB illustrations, plus custom workout plans saved on the device. Plans can be created, edited, reordered by dragging, duplicated, and deleted, and each plan has a locally bundled icon category for quick recognition in the calendar. A bottom-sheet checklist adds multiple catalog exercises at once; exercises already in a plan are disabled in the picker. Each exercise has configurable sets, repetitions, target weight, and rest time, with stepper controls for quick adjustments. Start a plan to log repetitions and weight set by set in a focused workout view with exercise photos, elapsed time, a fixed rest countdown, pause/resume, and complete or partial session saving.

The mobile viewport prevents accidental page zoom while scrolling or tapping controls. The settings button opens a placeholder panel for future options.

Workout plans, sessions, and body-weight entries are stored in the browser's local storage and remain available offline on that device. A plan contains a name, an optional description, an icon category, and an ordered list of catalog exercise IDs with their set, repetition, weight, and rest-time targets. The stepper changes sets and repetitions by 1, weight by 1 kg, and rest by 15 seconds. Starting loads use the catalog equipment where available: 10 kg for the barbell, 2 kg per dumbbell, and 0 kg for bodyweight-only exercises. Plans saved with the previous repetition-range format are migrated in memory using the old minimum as the single repetition target and the applicable equipment starting load; plans without an icon use a generic category until next saved.

Starting a plan creates an independent session snapshot; editing the plan later does not change the active or saved workout. Each planned set is prefilled with its target repetitions and weight. Repetitions and weight can be adjusted with quick stepper buttons or entered directly; actual repetitions may exceed the target, while progress credit remains capped at the prescribed value per set. Optional RIR (0–10) can be entered before completing the set. The rest timer uses the exercise's configured rest, stays fixed on screen until dismissed or replaced, and pauses with the elapsed workout timer. One active workout is supported at a time; it can be resumed after navigating elsewhere or reloading the app. Ending with unfinished sets requires confirmation and saves the session as partial. Each saved session stores a completion percentage based on completed repetitions against all prescribed repetitions, capped per set. The calendar groups sessions by their local start date, showing each session's icon and percentage; tapping a day reveals all its sessions. Completed and partial sessions also appear in history with date, duration, progress, and per-set details; an individual session can be deleted after confirmation.

Body weight can be added manually in kilograms. The dashboard shows the latest measurement, its change from the previous entry, a chart for the last 7 days, 30 days, or year, and the five most recent measurements. The chart keeps unmeasured days on the date axis without adding a marker and scales the vertical range to the recorded values.

## Run locally

From this directory, start Python's static server:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in a browser. Load the app once while online; after the service worker activates, reload it to check the cached shell offline.

## Publish and install on iPhone

This repository includes a GitHub Actions workflow that publishes the static app to GitHub Pages whenever a commit is pushed to `main`.

1. Create a GitHub repository for FitTrack. To connect it to this local project and publish the `main` branch, run:

   ```sh
   git remote add origin https://github.com/<username>/FitTrack.git
   git push -u origin main
   ```

2. In the repository's **Settings → Pages**, select **GitHub Actions** as the deployment source if it is not already selected.
3. Wait for the **Deploy FitTrack** workflow to finish. GitHub will show the HTTPS site URL in the workflow run and the Pages settings.
4. On iPhone, open that HTTPS URL in Safari, tap **Share → Add to Home Screen**, then tap **Add**. If iOS offers **Open as Web App**, leave it enabled.

The app is a PWA, not a native iOS app. Its plans, workout history, and body-weight entries stay in local storage on each device; they do not sync between phones. Publishing the app makes its code and exercise catalog available at the site URL, not anyone's locally saved workout data. The service worker keeps the app shell and exercise images available offline after the first successful load. GitHub Pages sites are public; use a public repository for a free public deployment, or a hosting plan that supports publishing from a private repository if the source must remain private.

## Exercise illustration credits

All 35 catalog exercises use locally bundled static WebP illustrations from the free tier of the [RepDB exercise dataset](https://github.com/RepDB/exercise-dataset). Start and peak poses appear together in exercise details. Some references show a close variant; differences are labeled in the app, while the exercise instructions remain specific to the listed FitTrack movement. Barbell bench-press variations explicitly require a stable rack or a spotter. The images are available offline. The original FitTrack SVG sprite remains as a fallback for future exercises without dataset media. This app does not include premium samples or real-motion GIFs.

Attribution: [Exercise data by RepDB (repdb.co)](https://repdb.co). See the [dataset-specific license terms](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md).
