import { exercises, muscleGroups } from "./exercise-data.js";
import { initializeDashboard } from "./dashboard.js?v=13";
import { initializePlanManager } from "./plan-manager.js?v=16";
import { initializeWorkoutSession } from "./workout-session.js?v=17";
import { initializeDataTransfer } from "./data-transfer.js?v=12";
import { initializeProgress } from "./progress.js?v=5";
import { initializeRecovery } from "./recovery.js?v=4";
import { initializeHome } from "./home.js?v=1";

const screens = new Set(["today", "progress", "plans", "catalog", "history", "workout"]);
const screenElements = document.querySelectorAll(".screen");
const navigationButtons = document.querySelectorAll("[data-screen-target]");
const exerciseGrid = document.querySelector("#exercise-grid");
const exerciseSearch = document.querySelector("#exercise-search");
const exerciseFilters = document.querySelector("#exercise-filters");
const exerciseResultCount = document.querySelector("#exercise-result-count");
const noExerciseResults = document.querySelector("#exercise-no-results");
const exerciseDialog = document.querySelector("#exercise-dialog");
const settingsDialog = document.querySelector("#settings-dialog");
const settingsButton = document.querySelector("#settings-button");
const settingsCloseButton = document.querySelector("#settings-close");
const resumeWorkoutButton = document.querySelector("#resume-active-workout");
const bottomNav = document.querySelector("#bottom-nav");
const navIndicator = document.querySelector("#nav-indicator");
const miniPlayerRing = document.querySelector("#mini-player-ring");
const miniPlayerLabel = document.querySelector("#mini-player-label");
const miniPlayerTitle = document.querySelector("#mini-player-title");
const miniPlayerTime = document.querySelector("#mini-player-time");
const themeStorageKey = "fittrack.accentTheme";
const highContrastStorageKey = "fittrack.highContrast";
const reduceMotionStorageKey = "fittrack.reduceMotion";
const restDaysStorageKey = "fittrack.restDays";
const colorModeStorageKey = "fittrack.colorMode";
const themes = new Set(["lime", "blue", "red", "mono"]);
const colorModes = new Set(["dark", "light", "system"]);
const svgNamespace = "http://www.w3.org/2000/svg";
let activeMuscleGroup = "Tutti";
let currentScreen = "today";
let hasActiveWorkout = false;
let workoutManager = null;
let dashboardManager = null;
let progressManager = null;
let planManager = null;
let homeManager = null;
let restDays = [];
const titles = {
  today: "Oggi",
  progress: "Progressi",
  plans: "Schede",
  catalog: "Esercizi",
  history: "Storico",
  workout: "Allenamento",
};

function showScreen(screenName) {
  if (!screens.has(screenName)) {
    return;
  }

  for (const screen of screenElements) {
    screen.hidden = screen.id !== `screen-${screenName}`;
  }

  for (const button of navigationButtons) {
    if (button.dataset.screenTarget === screenName) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  }

  if (currentScreen !== screenName) {
    window.scrollTo({ top: 0 });
  }
  if (screenName === "today") {
    homeManager?.refresh();
  }
  currentScreen = screenName;
  document.title = `${titles[screenName]} — FitTrack`;
  document.documentElement.classList.remove("nav-compact");
  updateNavIndicator();
  updateMiniPlayer();
}

function updateNavIndicator(animate = true) {
  const activeButton = bottomNav.querySelector('.nav-item[aria-current="page"]');
  navIndicator.classList.toggle("no-transition", !animate);
  navIndicator.classList.toggle("is-visible", Boolean(activeButton));
  if (activeButton) {
    navIndicator.style.setProperty("--indicator-x", `${activeButton.offsetLeft}px`);
    navIndicator.style.setProperty("--indicator-width", `${activeButton.offsetWidth}px`);
  }
  if (!animate) {
    navIndicator.getBoundingClientRect();
    navIndicator.classList.remove("no-transition");
  }
}

function formatMiniClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const pad = (value) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
    : `${pad(minutes)}:${pad(seconds % 60)}`;
}

function updateMiniPlayer() {
  const summary = hasActiveWorkout ? workoutManager?.getActiveSummary() : null;
  const visible = Boolean(summary) && currentScreen !== "workout";
  resumeWorkoutButton.hidden = !visible;
  document.documentElement.classList.toggle("has-mini-player", visible);
  if (!visible) {
    return;
  }

  const resting = summary.restRemainingSeconds !== null;
  const restDone = resting && (summary.restCompleted || summary.restRemainingSeconds === 0);
  resumeWorkoutButton.classList.toggle("is-resting", resting && !restDone);
  resumeWorkoutButton.classList.toggle("is-rest-done", restDone);
  resumeWorkoutButton.classList.toggle("is-paused", summary.status === "paused");
  miniPlayerTitle.textContent = summary.planName;
  if (restDone) {
    miniPlayerLabel.textContent = "Recupero finito";
    miniPlayerTime.textContent = "Vai";
    miniPlayerRing.style.setProperty("--ring-value", "100");
  } else if (resting) {
    miniPlayerLabel.textContent = "Recupero";
    miniPlayerTime.textContent = formatMiniClock(summary.restRemainingSeconds);
    miniPlayerRing.style.setProperty(
      "--ring-value",
      String(Math.min(100, (summary.restRemainingSeconds / Math.max(1, summary.restDurationSeconds)) * 100)),
    );
  } else {
    miniPlayerLabel.textContent = summary.status === "paused" ? "In pausa" : "In corso";
    miniPlayerTime.textContent = formatMiniClock(summary.elapsedSeconds);
    miniPlayerRing.style.setProperty(
      "--ring-value",
      String(summary.plannedSets === 0 ? 0 : (summary.completedSets / summary.plannedSets) * 100),
    );
  }
  resumeWorkoutButton.setAttribute(
    "aria-label",
    `Torna all’allenamento ${summary.planName}: ${miniPlayerLabel.textContent} ${miniPlayerTime.textContent}`,
  );
}

function updateActiveWorkoutLink(isActive) {
  hasActiveWorkout = isActive;
  updateMiniPlayer();
  homeManager?.refresh();
}

for (const button of navigationButtons) {
  button.addEventListener("click", () => {
    showScreen(button.dataset.screenTarget);
  });
}
for (const button of bottomNav.querySelectorAll(".nav-item")) {
  button.addEventListener("click", () => {
    button.classList.remove("is-bouncing");
    void button.offsetWidth;
    button.classList.add("is-bouncing");
  });
  button.addEventListener("animationend", () => button.classList.remove("is-bouncing"));
}
resumeWorkoutButton.addEventListener("click", () => workoutManager?.resume());
window.addEventListener("resize", () => updateNavIndicator(false));
window.setInterval(updateMiniPlayer, 1000);

// Compatta la barra quando si scorre verso il basso, la riapre risalendo.
let lastScrollY = window.scrollY;
window.addEventListener(
  "scroll",
  () => {
    const y = window.scrollY;
    const delta = y - lastScrollY;
    if (Math.abs(delta) < 6) {
      return;
    }
    const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 24;
    document.documentElement.classList.toggle("nav-compact", delta > 0 && y > 80 && !nearBottom);
    lastScrollY = y;
  },
  { passive: true },
);

showScreen("today");
updateNavIndicator(false);

function createExerciseIllustration(exercise, isDecorative = false, showSequence = false) {
  if (exercise.repdbImages) {
    const images = exercise.repdbImages;
    const imageEntries =
      showSequence && images.start && images.peak
        ? [["Inizio", images.start], ["Picco", images.peak]]
        : [[images.main ? "Posizione" : "Picco", images.peak ?? images.main ?? images.start]];

    if (!showSequence) {
      const image = document.createElement("img");
      image.className = "exercise-photo";
      image.src = `./assets/repdb/${imageEntries[0][1]}`;
      image.alt = isDecorative ? "" : `${imageEntries[0][0]}: ${exercise.name}`;
      image.loading = "lazy";
      image.decoding = "async";
      return image;
    }

    const sequence = document.createElement("div");
    sequence.className = "exercise-image-sequence";
    for (const [label, filename] of imageEntries) {
      const figure = document.createElement("figure");
      figure.className = "exercise-pose";

      const image = document.createElement("img");
      image.src = `./assets/repdb/${filename}`;
      image.alt = `${label}: ${exercise.name}`;
      image.loading = "eager";
      image.decoding = "async";

      const caption = document.createElement("figcaption");
      caption.textContent = label;
      figure.append(image, caption);
      sequence.append(figure);
    }
    return sequence;
  }

  const illustration = document.createElementNS(svgNamespace, "svg");
  illustration.setAttribute("viewBox", "0 0 180 120");
  illustration.setAttribute("class", "exercise-diagram");
  illustration.setAttribute("focusable", "false");

  if (isDecorative) {
    illustration.setAttribute("aria-hidden", "true");
  } else {
    illustration.setAttribute("role", "img");
    illustration.setAttribute("aria-label", `Schema illustrativo: ${exercise.name}`);
  }

  const use = document.createElementNS(svgNamespace, "use");
  use.setAttribute("href", `./assets/exercise-diagrams.svg#${exercise.illustration}`);
  illustration.append(use);
  return illustration;
}

function createExerciseCard(exercise) {
  const card = document.createElement("button");
  card.className = "exercise-card";
  card.type = "button";
  card.setAttribute("aria-label", `Apri ${exercise.name}, gruppo ${exercise.group}`);

  const art = document.createElement("span");
  art.className = "exercise-card-art";
  art.append(createExerciseIllustration(exercise, true));

  const content = document.createElement("span");
  content.className = "exercise-card-content";

  const group = document.createElement("span");
  group.className = "exercise-card-group";
  group.textContent = exercise.group;

  const name = document.createElement("span");
  name.className = "exercise-card-name";
  name.textContent = exercise.name;

  const equipment = document.createElement("span");
  equipment.className = "exercise-card-equipment";
  equipment.textContent = exercise.equipment.join(" · ");

  content.append(group, name, equipment);
  card.append(art, content);
  card.addEventListener("click", () => openExerciseDetails(exercise));
  return card;
}

function renderExerciseFilters() {
  const groups = ["Tutti", ...muscleGroups];
  exerciseFilters.replaceChildren();

  for (const group of groups) {
    const filter = document.createElement("button");
    filter.className = "filter-chip";
    filter.type = "button";
    filter.textContent = group;
    filter.setAttribute("aria-pressed", String(group === activeMuscleGroup));
    filter.addEventListener("click", () => {
      activeMuscleGroup = group;
      renderExerciseFilters();
      renderExerciseList();
    });
    exerciseFilters.append(filter);
  }
}

function renderExerciseList() {
  const query = exerciseSearch.value.trim().toLocaleLowerCase("it-IT");
  const matchingExercises = exercises.filter((exercise) => {
    const matchesGroup = activeMuscleGroup === "Tutti" || exercise.group === activeMuscleGroup;
    const searchableText = [
      exercise.name,
      exercise.group,
      exercise.primaryMuscle,
      ...exercise.secondaryMuscles,
      ...exercise.equipment,
    ].join(" ").toLocaleLowerCase("it-IT");
    return matchesGroup && searchableText.includes(query);
  });

  exerciseGrid.replaceChildren(...matchingExercises.map(createExerciseCard));
  exerciseResultCount.textContent = `${matchingExercises.length} ${matchingExercises.length === 1 ? "esercizio" : "esercizi"}`;
  noExerciseResults.hidden = matchingExercises.length > 0;
}

function appendListItems(list, values) {
  list.replaceChildren(
    ...values.map((value) => {
      const item = document.createElement("li");
      item.textContent = value;
      return item;
    }),
  );
}

function openExerciseDetails(exercise) {
  document.querySelector("#exercise-detail-group").textContent = exercise.group;
  document.querySelector("#exercise-detail-title").textContent = exercise.name;
  document.querySelector("#exercise-detail-muscles").textContent =
    `Principale: ${exercise.primaryMuscle}${exercise.secondaryMuscles.length ? ` · Secondari: ${exercise.secondaryMuscles.join(", ")}` : ""}`;
  document.querySelector("#exercise-detail-description").textContent = exercise.description;

  const detailArt = document.querySelector("#exercise-detail-art");
  const detailIllustration = createExerciseIllustration(exercise, false, true);
  if (exercise.repdbNote) {
    const note = document.createElement("p");
    note.className = "exercise-image-note";
    note.textContent = exercise.repdbNote;
    detailArt.replaceChildren(detailIllustration, note);
  } else {
    detailArt.replaceChildren(detailIllustration);
  }
  appendListItems(document.querySelector("#exercise-detail-equipment"), exercise.equipment);
  appendListItems(document.querySelector("#exercise-detail-technique"), exercise.technique);
  appendListItems(document.querySelector("#exercise-detail-errors"), exercise.commonMistakes);
  exerciseDialog.showModal();
}

renderExerciseFilters();
renderExerciseList();
exerciseSearch.addEventListener("input", renderExerciseList);
workoutManager = initializeWorkoutSession(exercises, {
  openWorkoutScreen: () => showScreen("workout"),
  openHistoryScreen: () => showScreen("history"),
  openHomeScreen: () => showScreen("today"),
  onActiveSessionChange: updateActiveWorkoutLink,
  onHistoryChange: () => {
    dashboardManager?.refresh();
    progressManager?.refresh();
    planManager?.refresh();
    homeManager?.refresh();
  },
});
planManager = initializePlanManager(exercises, {
  onStartWorkout: workoutManager.start,
  onPlansChange: () => {
    dashboardManager?.refresh();
    homeManager?.refresh();
  },
  getSessions: workoutManager.getHistory,
});
homeManager = initializeHome({
  getPlans: planManager.getPlans,
  getSessions: workoutManager.getHistory,
  getActiveSession: workoutManager.getActiveSummary,
  onStart: (plan) => {
    const fullPlan = planManager.getPlans().find((item) => item.id === plan.id);
    if (fullPlan) {
      workoutManager.start(fullPlan);
    }
  },
  onResume: () => workoutManager.resume(),
  onCreatePlan: () => {
    showScreen("plans");
    document.querySelector("#screen-plans [data-open-plan-editor]")?.click();
  },
});
dashboardManager = initializeDashboard({
  getPlans: planManager.getPlans,
  getSessions: workoutManager.getHistory,
  getRestDays: () => restDays,
});
progressManager = initializeProgress(exercises, workoutManager.getHistory, muscleGroups);
initializeRecovery();

const restDayOptions = document.querySelector("#rest-day-options");
const restDayStatus = document.querySelector("#rest-day-status");
const accessibilityStatus = document.querySelector("#accessibility-status");
const restDayNames = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mer" },
  { value: 4, label: "Gio" },
  { value: 5, label: "Ven" },
  { value: 6, label: "Sab" },
  { value: 0, label: "Dom" },
];
try {
  const savedRestDays = window.localStorage.getItem(restDaysStorageKey);
  if (savedRestDays !== null) {
    const parsedRestDays = JSON.parse(savedRestDays);
    if (
      parsedRestDays?.version !== 1 ||
      !Array.isArray(parsedRestDays.days) ||
      !parsedRestDays.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) ||
      new Set(parsedRestDays.days).size !== parsedRestDays.days.length
    ) {
      throw new Error("I giorni di riposo salvati non hanno un formato valido.");
    }
    restDays = parsedRestDays.days;
  }
} catch (error) {
  console.error("Lettura dei giorni di riposo non riuscita.", error);
  restDayStatus.textContent = "Le preferenze salvate non sono leggibili; cambiale per sostituirle.";
  restDayStatus.dataset.state = "error";
}
dashboardManager.refresh();

for (const day of restDayNames) {
  const label = document.createElement("label");
  label.className = "rest-day-option";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.value = String(day.value);
  input.checked = restDays.includes(day.value);
  input.addEventListener("change", () => {
    const nextRestDays = [...restDayOptions.querySelectorAll("input:checked")]
      .map((checkedInput) => Number(checkedInput.value))
      .sort((first, second) => first - second);
    try {
      window.localStorage.setItem(
        restDaysStorageKey,
        JSON.stringify({ version: 1, days: nextRestDays }),
      );
      restDays = nextRestDays;
      restDayStatus.textContent = "Giorni di riposo aggiornati.";
      restDayStatus.dataset.state = "success";
      dashboardManager.refresh();
    } catch (error) {
      console.error("Salvataggio dei giorni di riposo non riuscito.", error);
      restDayStatus.textContent = "La modifica non è stata salvata; il calendario non è cambiato.";
      restDayStatus.dataset.state = "error";
      input.checked = !input.checked;
    }
  });
  const text = document.createElement("span");
  text.textContent = day.label;
  label.append(input, text);
  restDayOptions.append(label);
}

function setupAccessibilityPreference(storageKey, input, attribute, label) {
  const savedValue = (() => {
    try {
      const value = window.localStorage.getItem(storageKey);
      if (value !== null && value !== "true" && value !== "false") {
        throw new Error("La preferenza salvata non ha un formato valido.");
      }
      return value === "true";
    } catch (error) {
      console.error(`Lettura dell’opzione ${label} non riuscita.`, error);
      accessibilityStatus.textContent =
        "Una preferenza non è leggibile; le modifiche successive possono sostituirla.";
      accessibilityStatus.dataset.state = "error";
      return false;
    }
  })();
  input.checked = savedValue;
  document.documentElement.dataset[attribute] = String(savedValue);
  input.addEventListener("change", () => {
    const previousValue = input.checked;
    document.documentElement.dataset[attribute] = String(previousValue);
    try {
      window.localStorage.setItem(storageKey, String(previousValue));
      accessibilityStatus.textContent = "Preferenze di accessibilità aggiornate.";
      accessibilityStatus.dataset.state = "success";
    } catch (error) {
      console.error(`Salvataggio dell’opzione ${label} non riuscito.`, error);
      accessibilityStatus.textContent = "L’opzione è attiva solo per questa visita; non è stata salvata.";
      accessibilityStatus.dataset.state = "error";
    }
  });
}

setupAccessibilityPreference(
  highContrastStorageKey,
  document.querySelector("#high-contrast-toggle"),
  "highContrast",
  "contrasto elevato",
);
setupAccessibilityPreference(
  reduceMotionStorageKey,
  document.querySelector("#reduce-motion-toggle"),
  "reduceMotion",
  "riduzione animazioni",
);
const restAlertToggle = document.querySelector("#rest-alert-toggle");
try {
  restAlertToggle.checked = window.localStorage.getItem("fittrack.restAlert") !== "false";
} catch {
  restAlertToggle.checked = true;
}
restAlertToggle.addEventListener("change", () => {
  try {
    window.localStorage.setItem("fittrack.restAlert", String(restAlertToggle.checked));
    accessibilityStatus.textContent = restAlertToggle.checked
      ? "Avviso di fine recupero attivo."
      : "Avviso di fine recupero disattivato.";
    accessibilityStatus.dataset.state = "success";
  } catch (error) {
    console.error("Salvataggio dell’avviso di recupero non riuscito.", error);
    accessibilityStatus.textContent = "La preferenza non è stata salvata.";
    accessibilityStatus.dataset.state = "error";
  }
});
const summaryDialog = document.querySelector("#workout-summary-dialog");
summaryDialog.addEventListener("click", (event) => {
  if (event.target === summaryDialog) {
    summaryDialog.close();
  }
});

document.querySelector("#exercise-dialog .dialog-close").addEventListener("click", () => exerciseDialog.close());
exerciseDialog.addEventListener("click", (event) => {
  if (event.target === exerciseDialog) {
    exerciseDialog.close();
  }
});
settingsButton.addEventListener("click", () => settingsDialog.showModal());
settingsCloseButton.addEventListener("click", () => settingsDialog.close());
settingsDialog.addEventListener("click", (event) => {
  if (event.target === settingsDialog) {
    settingsDialog.close();
  }
});

const systemLightQuery = window.matchMedia("(prefers-color-scheme: light)");
let activeColorMode = "dark";

function updateThemeColorMeta() {
  const background = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background || "#111411");
}

function applyColorMode(mode) {
  activeColorMode = mode;
  const resolved = mode === "system" ? (systemLightQuery.matches ? "light" : "dark") : mode;
  document.documentElement.dataset.mode = resolved;
  document.querySelectorAll('input[name="color-mode"]').forEach((input) => {
    input.checked = input.value === mode;
  });
  updateThemeColorMeta();
}

function applyTheme(theme) {
  document.documentElement.dataset.accent = theme;
  updateThemeColorMeta();
  document.querySelectorAll('input[name="accent-theme"]').forEach((input) => {
    input.checked = input.value === theme;
  });
}

const themeStatus = document.querySelector("#theme-status");
let activeTheme = "lime";
try {
  const savedTheme = window.localStorage.getItem(themeStorageKey);
  if (themes.has(savedTheme)) {
    activeTheme = savedTheme;
  }
} catch (error) {
  console.error("Lettura del tema salvato non riuscita.", error);
  themeStatus.textContent = "Il colore scelto non può essere letto da questo browser.";
  themeStatus.dataset.state = "error";
}
applyTheme(activeTheme);

try {
  const savedMode = window.localStorage.getItem(colorModeStorageKey);
  if (colorModes.has(savedMode)) {
    activeColorMode = savedMode;
  }
} catch (error) {
  console.error("Lettura dell’aspetto salvato non riuscita.", error);
}
applyColorMode(activeColorMode);
systemLightQuery.addEventListener("change", () => {
  if (activeColorMode === "system") {
    applyColorMode("system");
  }
});
document.querySelectorAll('input[name="color-mode"]').forEach((input) => {
  input.addEventListener("change", () => {
    if (!colorModes.has(input.value)) {
      return;
    }
    applyColorMode(input.value);
    try {
      window.localStorage.setItem(colorModeStorageKey, input.value);
      themeStatus.textContent = "";
      themeStatus.dataset.state = "success";
    } catch (error) {
      console.error("Salvataggio dell’aspetto non riuscito.", error);
      themeStatus.textContent = "L’aspetto cambia ora, ma non è stato possibile salvarlo.";
      themeStatus.dataset.state = "error";
    }
  });
});
document.querySelectorAll('input[name="accent-theme"]').forEach((input) => {
  input.addEventListener("change", () => {
    if (!themes.has(input.value)) {
      return;
    }
    applyTheme(input.value);
    try {
      window.localStorage.setItem(themeStorageKey, input.value);
      themeStatus.textContent = "";
      themeStatus.dataset.state = "success";
    } catch (error) {
      console.error("Salvataggio del tema non riuscito.", error);
      themeStatus.textContent = "Il colore cambia ora, ma non è stato possibile salvarlo.";
      themeStatus.dataset.state = "error";
    }
  });
});

initializeDataTransfer(exercises);

const isLocalDev = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

if ("serviceWorker" in navigator) {
  if (isLocalDev) {
    // In sviluppo niente cache: rimuove eventuali service worker e cache già installati.
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    });
    if ("caches" in window) {
      caches.keys().then((keys) => keys.forEach((key) => caches.delete(key)));
    }
  } else {
    navigator.serviceWorker
      .register("./service-worker.js")
      .catch((error) => {
        console.error("Registrazione del service worker non riuscita.", error);
      });
  }
}
