import { exercises, muscleGroups } from "./exercise-data.js";
import { initializeDashboard } from "./dashboard.js?v=5";
import { initializePlanManager } from "./plan-manager.js?v=11";
import { initializeWorkoutSession } from "./workout-session.js?v=8";
import { initializeDataTransfer } from "./data-transfer.js?v=2";

const screens = new Set(["today", "plans", "catalog", "history", "workout"]);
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
const themeStorageKey = "fittrack.accentTheme";
const themes = new Set(["lime", "blue", "red"]);
const svgNamespace = "http://www.w3.org/2000/svg";
let activeMuscleGroup = "Tutti";
let currentScreen = "today";
let hasActiveWorkout = false;
let workoutManager = null;
let dashboardManager = null;
const titles = {
  today: "Oggi",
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

  currentScreen = screenName;
  document.title = `${titles[screenName]} — FitTrack`;
  resumeWorkoutButton.hidden = !hasActiveWorkout || screenName === "workout";
}

function updateActiveWorkoutLink(isActive) {
  hasActiveWorkout = isActive;
  resumeWorkoutButton.hidden = !hasActiveWorkout || currentScreen === "workout";
}

for (const button of navigationButtons) {
  button.addEventListener("click", () => {
    showScreen(button.dataset.screenTarget);
  });
}
resumeWorkoutButton.addEventListener("click", () => workoutManager?.resume());

showScreen("today");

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
  onActiveSessionChange: updateActiveWorkoutLink,
  onHistoryChange: () => dashboardManager?.refresh(),
});
const planManager = initializePlanManager(exercises, {
  onStartWorkout: workoutManager.start,
  onPlansChange: () => dashboardManager?.refresh(),
});
dashboardManager = initializeDashboard({
  getPlans: planManager.getPlans,
  getSessions: workoutManager.getHistory,
});
document.querySelector(".dialog-close").addEventListener("click", () => exerciseDialog.close());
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

function applyTheme(theme) {
  document.documentElement.dataset.accent = theme;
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

if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./service-worker.js")
    .catch((error) => {
      console.error("Registrazione del service worker non riuscita.", error);
    });
}
