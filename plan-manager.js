import { estimatePlanMinutes } from "./home.js?v=1";
import {
  createWorkoutIcon,
  defaultWorkoutIconId,
  getWorkoutIconLabel,
  isWorkoutIconId,
  workoutIconOptions,
} from "./workout-icons.js?v=4";

const storageKey = "fittrack.workoutPlans";
const planNameInput = document.querySelector("#plan-name");
const planDescriptionInput = document.querySelector("#plan-description");
const planEditorDialog = document.querySelector("#plan-editor-dialog");
const planEditorForm = document.querySelector("#plan-editor-form");
const planEditorTitle = document.querySelector("#plan-editor-title");
const planExerciseList = document.querySelector("#plan-exercise-editor-list");
const planFormStatus = document.querySelector("#plan-form-status");
const planStorageError = document.querySelector("#plan-storage-error");
const planIconOptionsContainer = document.querySelector("#plan-icon-options");
const plansEmpty = document.querySelector("#plans-empty");
const plansList = document.querySelector("#plans-list");
const exercisePickerDialog = document.querySelector("#exercise-picker-dialog");
const exercisePickerSearch = document.querySelector("#exercise-picker-search");
const exercisePickerList = document.querySelector("#exercise-picker-list");
const exercisePickerCount = document.querySelector("#exercise-picker-count");
const confirmAddExercisesButton = document.querySelector("#confirm-add-exercises");
const exercisePickerDragZone = document.querySelector("#exercise-picker-drag-zone");
const exerciseById = new Map();

let catalogExercises = [];
let plans = [];
let editingPlanId = null;
let workingExercises = [];
let selectedExerciseIds = new Set();
let activeExerciseDrag = null;
let activePickerDrag = null;
let storageReadFailed = false;
let storageMessage = "";
let startWorkoutHandler = () => {};
let onPlansChange = () => {};
let getSessions = () => [];

function createId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  const values = new Uint32Array(4);
  globalThis.crypto.getRandomValues(values);
  return Array.from(values, (value) => value.toString(16).padStart(8, "0")).join("-");
}

function isValidPlanBase(plan) {
  return (
    plan !== null &&
    typeof plan === "object" &&
    typeof plan.id === "string" &&
    plan.id.length > 0 &&
    typeof plan.name === "string" &&
    plan.name.trim().length > 0 &&
    plan.name.length <= 60 &&
    typeof plan.description === "string" &&
    plan.description.length <= 240 &&
    Array.isArray(plan.exercises) &&
    plan.exercises.length > 0
  );
}

function hasUniqueExerciseConfigIds(plan) {
  const ids = plan.exercises.map((config) => config.id);
  return new Set(ids).size === ids.length;
}

function isValidExerciseConfig(config) {
  return (
    config !== null &&
    typeof config === "object" &&
    typeof config.id === "string" &&
    config.id.length > 0 &&
    typeof config.exerciseId === "string" &&
    exerciseById.has(config.exerciseId) &&
    Number.isInteger(config.sets) &&
    config.sets >= 1 &&
    config.sets <= 20 &&
    Number.isInteger(config.reps) &&
    config.reps >= 1 &&
    config.reps <= 100 &&
    Number.isFinite(config.weightKg) &&
    config.weightKg >= 0 &&
    config.weightKg <= 500 &&
    Number.isInteger(config.restSeconds) &&
    config.restSeconds >= 0 &&
    config.restSeconds <= 3600
  );
}

function isValidPlan(plan) {
  return (
    isValidPlanBase(plan) &&
    (plan.iconId === undefined || isWorkoutIconId(plan.iconId)) &&
    plan.exercises.every(isValidExerciseConfig) &&
    hasUniqueExerciseConfigIds(plan)
  );
}

function isValidLegacyExerciseConfig(config) {
  return (
    config !== null &&
    typeof config === "object" &&
    typeof config.id === "string" &&
    config.id.length > 0 &&
    typeof config.exerciseId === "string" &&
    exerciseById.has(config.exerciseId) &&
    Number.isInteger(config.sets) &&
    config.sets >= 1 &&
    config.sets <= 20 &&
    Number.isInteger(config.repsMin) &&
    config.repsMin >= 1 &&
    config.repsMin <= 100 &&
    Number.isInteger(config.repsMax) &&
    config.repsMax >= config.repsMin &&
    config.repsMax <= 100 &&
    Number.isInteger(config.restSeconds) &&
    config.restSeconds >= 0 &&
    config.restSeconds <= 3600
  );
}

function isValidLegacyPlan(plan) {
  return (
    isValidPlanBase(plan) &&
    plan.exercises.every(isValidLegacyExerciseConfig) &&
    hasUniqueExerciseConfigIds(plan)
  );
}

function migrateLegacyPlan(plan) {
  return {
    ...plan,
    iconId: isWorkoutIconId(plan.iconId) ? plan.iconId : defaultWorkoutIconId,
    exercises: plan.exercises.map((config) => ({
      id: config.id,
      exerciseId: config.exerciseId,
      sets: config.sets,
      reps: config.repsMin,
      weightKg: getDefaultWeight(config.exerciseId),
      restSeconds: config.restSeconds,
    })),
  };
}

function loadPlans() {
  const storedPlans = window.localStorage.getItem(storageKey);
  if (storedPlans === null) {
    return [];
  }

  const parsedPlans = JSON.parse(storedPlans);
  if (
    !Array.isArray(parsedPlans) ||
    new Set(parsedPlans.map((plan) => plan?.id)).size !== parsedPlans.length
  ) {
    throw new Error("I dati delle schede salvate non hanno un formato valido.");
  }

  if (parsedPlans.every(isValidPlan)) {
    return parsedPlans.map((plan) => ({
      ...plan,
      iconId: isWorkoutIconId(plan.iconId) ? plan.iconId : defaultWorkoutIconId,
    }));
  }
  if (parsedPlans.every(isValidLegacyPlan)) {
    return parsedPlans.map(migrateLegacyPlan);
  }

  throw new Error("I dati delle schede salvate non hanno un formato valido.");
}

function setFormStatus(message, isError = false) {
  planFormStatus.textContent = message;
  planFormStatus.dataset.state = isError ? "error" : "success";
}

function renderStorageMessage() {
  planStorageError.textContent = storageMessage;
  planStorageError.hidden = storageMessage.length === 0;
  document.querySelectorAll("[data-open-plan-editor]").forEach((button) => {
    button.disabled = storageReadFailed;
  });
}

function setStorageMessage(message) {
  storageMessage = message;
  renderStorageMessage();
}

function persistPlans(nextPlans) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(nextPlans));
  } catch (error) {
    console.error("Salvataggio delle schede non riuscito.", error);
    const message = "Salvataggio non riuscito. Le modifiche non sono state applicate; controlla lo spazio disponibile sul dispositivo.";
    setStorageMessage(message);
    setFormStatus(message, true);
    return false;
  }

  plans = nextPlans;
  setStorageMessage("");
  renderPlans();
  onPlansChange();
  return true;
}

function renderPlanIconOptions() {
  planIconOptionsContainer.replaceChildren(
    ...workoutIconOptions.map((option) => {
      const label = document.createElement("label");
      label.className = "plan-icon-option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "plan-icon";
      input.value = option.id;
      input.defaultChecked = option.id === defaultWorkoutIconId;
      input.checked = input.defaultChecked;
      const icon = createWorkoutIcon(option.id, "workout-icon");
      const text = document.createElement("span");
      text.textContent = option.label;
      label.append(input, icon, text);
      return label;
    }),
  );
}

function setStepperButtons(decrementButton, incrementButton, input, field) {
  const value = Number(input.value);
  decrementButton.disabled = Number.isFinite(value) && value <= field.min;
  incrementButton.disabled = Number.isFinite(value) && value >= field.max;
}

function createStepperButton(direction, field, exercise, input, index) {
  const button = document.createElement("button");
  button.className = "plan-step-button";
  button.type = "button";
  button.textContent = direction < 0 ? "−" : "+";
  button.setAttribute(
    "aria-label",
    `${direction < 0 ? "Diminuisci" : "Aumenta"} ${field.label.toLocaleLowerCase("it-IT")} per ${exercise.name}`,
  );
  button.addEventListener("click", () => {
    const enteredValue = Number(input.value);
    const currentValue = Number.isFinite(enteredValue) ? enteredValue : field.min;
    const nextValue = Math.min(
      field.max,
      Math.max(field.min, currentValue + direction * field.step),
    );
    const roundedValue =
      field.key === "weightKg"
        ? Math.round((nextValue + Number.EPSILON) * 100) / 100
        : Math.round(nextValue);
    input.value = String(roundedValue);
    workingExercises[index][field.key] = roundedValue;
        setStepperButtons(input.previousElementSibling, input.nextElementSibling, input, field);
  });
  return button;
}

function formatWeight(weight) {
  return Number(weight).toLocaleString("it-IT", { maximumFractionDigits: 2 });
}

function getDefaultWeight(exerciseId) {
  const exercise = exerciseById.get(exerciseId);
  const equipment = exercise?.equipment.join(" ").toLocaleLowerCase("it-IT") ?? "";
  if (equipment.includes("bilanciere da 10 kg")) {
    return 10;
  }
  if (equipment.includes("manubri da 2 kg") || equipment.includes("manubrio da 2 kg")) {
    return 2;
  }
  return 0;
}

function createPlanExerciseCard(config, index) {
  const exercise = exerciseById.get(config.exerciseId);
  const card = document.createElement("article");
  card.className = "plan-exercise-editor";
  card.dataset.entryId = config.id;

  const heading = document.createElement("div");
  heading.className = "plan-exercise-editor-heading";

  const titleGroup = document.createElement("div");
  titleGroup.className = "plan-exercise-editor-title";

  const group = document.createElement("span");
  group.className = "plan-exercise-group";
  group.textContent = exercise.group;

  const title = document.createElement("h4");
  title.textContent = exercise.name;
  titleGroup.append(group, title);

  const actions = document.createElement("div");
  actions.className = "plan-exercise-order";
  const dragHandle = document.createElement("button");
  dragHandle.className = "plan-drag-handle";
  dragHandle.type = "button";
  dragHandle.dataset.entryId = config.id;
  dragHandle.setAttribute(
    "aria-label",
    `Trascina per riordinare ${exercise.name}; usa le frecce su e giù per spostarlo`,
  );
  dragHandle.innerHTML =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="7" cy="5" r="1.5"/><circle cx="13" cy="5" r="1.5"/><circle cx="7" cy="10" r="1.5"/><circle cx="13" cy="10" r="1.5"/><circle cx="7" cy="15" r="1.5"/><circle cx="13" cy="15" r="1.5"/></svg>';
  dragHandle.addEventListener("pointerdown", (event) => startExerciseDrag(event, config.id));
  dragHandle.addEventListener("pointermove", moveDraggedExercise);
  dragHandle.addEventListener("pointerup", finishExerciseDrag);
  dragHandle.addEventListener("pointercancel", finishExerciseDrag);
  dragHandle.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveExerciseByKeyboard(config.id, -1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      moveExerciseByKeyboard(config.id, 1);
    }
  });

  const removeButton = document.createElement("button");
  removeButton.className = "plan-small-button plan-remove-button";
  removeButton.type = "button";
  removeButton.textContent = "Rimuovi";
  removeButton.setAttribute("aria-label", `Rimuovi ${exercise.name} dalla scheda`);
  removeButton.addEventListener("click", () => removeExercise(index));

  actions.append(dragHandle, removeButton);
  heading.append(titleGroup, actions);

  const settings = document.createElement("div");
  settings.className = "plan-exercise-settings";
  const fields = [
    { key: "sets", label: "Serie", min: 1, max: 20, step: 1 },
    { key: "reps", label: "Ripetizioni", min: 1, max: 100, step: 1 },
    { key: "weightKg", label: "Peso (kg)", min: 0, max: 500, step: 1 },
    { key: "restSeconds", label: "Recupero (s)", min: 0, max: 3600, step: 15 },
  ];

  for (const field of fields) {
    const label = document.createElement("label");
    label.className = "plan-number-field";
    const labelText = document.createElement("span");
    labelText.textContent = field.label;

    const stepper = document.createElement("div");
    stepper.className = "plan-stepper";
    const input = document.createElement("input");
    input.type = "number";
    input.min = String(field.min);
    input.max = String(field.max);
    input.step = field.key === "weightKg" ? "any" : String(field.step);
    input.inputMode = field.key === "weightKg" ? "decimal" : "numeric";
    input.value = String(config[field.key]);
    input.setAttribute("aria-label", `${field.label} per ${exercise.name}`);
    const decrement = createStepperButton(-1, field, exercise, input, index);
    const increment = createStepperButton(1, field, exercise, input, index);
    input.addEventListener("input", () => {
      workingExercises[index][field.key] = input.value;
      setStepperButtons(decrement, increment, input, field);
    });

    stepper.replaceChildren(decrement, input, increment);
    setStepperButtons(decrement, increment, input, field);
    label.append(labelText, stepper);
    settings.append(label);
  }

  card.append(heading, settings);
  return card;
}

function renderPlanExercises() {
  if (workingExercises.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "plan-exercise-empty";
    emptyMessage.textContent = "Aggiungi almeno un esercizio alla scheda.";
    planExerciseList.replaceChildren(emptyMessage);
    return;
  }

  planExerciseList.replaceChildren(
    ...workingExercises.map((config, index) => createPlanExerciseCard(config, index)),
  );
}

function startExerciseDrag(event, entryId) {
  if (event.button !== 0 || !event.isPrimary) {
    return;
  }

  event.preventDefault();
  activeExerciseDrag = { pointerId: event.pointerId, entryId };
  event.currentTarget.setPointerCapture(event.pointerId);
  planExerciseList.classList.add("is-reordering");
  findExerciseCard(entryId)?.classList.add("is-dragging");
}

function findExerciseCard(entryId) {
  return [...planExerciseList.children].find((card) => card.dataset.entryId === entryId);
}

function moveDraggedExercise(event) {
  if (!activeExerciseDrag || event.pointerId !== activeExerciseDrag.pointerId) {
    return;
  }

  const draggedCard = findExerciseCard(activeExerciseDrag.entryId);
  if (!draggedCard) {
    return;
  }

  const targetCard = [...planExerciseList.children].find((card) => {
    if (card === draggedCard) {
      return false;
    }
    const bounds = card.getBoundingClientRect();
    return event.clientY < bounds.top + bounds.height / 2;
  });

  if (targetCard) {
    planExerciseList.insertBefore(draggedCard, targetCard);
  } else {
    planExerciseList.append(draggedCard);
  }
}

function finishExerciseDrag(event) {
  if (!activeExerciseDrag || event.pointerId !== activeExerciseDrag.pointerId) {
    return;
  }

  const orderedIds = [...planExerciseList.children].map((card) => card.dataset.entryId);
  const configById = new Map(workingExercises.map((config) => [config.id, config]));
  workingExercises = orderedIds.map((id) => configById.get(id));
  const focusedEntryId = activeExerciseDrag.entryId;
  activeExerciseDrag = null;
  planExerciseList.classList.remove("is-reordering");
  renderPlanExercises();
  [...planExerciseList.querySelectorAll(".plan-drag-handle")]
    .find((handle) => handle.dataset.entryId === focusedEntryId)
    ?.focus();
}

function moveExerciseByKeyboard(entryId, offset) {
  const index = workingExercises.findIndex((config) => config.id === entryId);
  const nextIndex = index + offset;
  if (index < 0 || nextIndex < 0 || nextIndex >= workingExercises.length) {
    return;
  }

  [workingExercises[index], workingExercises[nextIndex]] = [
    workingExercises[nextIndex],
    workingExercises[index],
  ];
  renderPlanExercises();
  [...planExerciseList.querySelectorAll(".plan-drag-handle")]
    .find((handle) => handle.dataset.entryId === entryId)
    ?.focus();
}

function removeExercise(index) {
  const [removedExercise] = workingExercises.splice(index, 1);
  const exercise = exerciseById.get(removedExercise.exerciseId);
  setFormStatus(`${exercise.name} rimosso dalla scheda.`);
  renderPlanExercises();
}

function updatePickerControls() {
  const count = selectedExerciseIds.size;
  exercisePickerCount.textContent =
    count === 0
      ? "Nessun esercizio selezionato"
      : `${count} ${count === 1 ? "esercizio selezionato" : "esercizi selezionati"}`;
  confirmAddExercisesButton.textContent = count > 0 ? `Aggiungi (${count})` : "Aggiungi";
  confirmAddExercisesButton.disabled = count === 0;
}

function renderExercisePickerList() {
  const query = exercisePickerSearch.value.trim().toLocaleLowerCase("it-IT");
  const matchingExercises = catalogExercises.filter((exercise) => {
    const searchableText = `${exercise.name} ${exercise.group} ${exercise.equipment.join(" ")}`;
    return searchableText.toLocaleLowerCase("it-IT").includes(query);
  });

  if (matchingExercises.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "exercise-picker-empty";
    emptyMessage.textContent = "Nessun esercizio trovato.";
    exercisePickerList.replaceChildren(emptyMessage);
    return;
  }

  const groups = new Map();
  for (const exercise of matchingExercises) {
    const groupExercises = groups.get(exercise.group) ?? [];
    groupExercises.push(exercise);
    groups.set(exercise.group, groupExercises);
  }

  const sections = [];
  for (const [groupName, groupExercises] of groups) {
    const section = document.createElement("section");
    section.className = "exercise-picker-group";
    const title = document.createElement("h3");
    title.textContent = groupName;
    const options = document.createElement("div");
    options.className = "exercise-picker-options";

    for (const exercise of groupExercises) {
      const alreadyAdded = workingExercises.some((config) => config.exerciseId === exercise.id);
      const label = document.createElement("label");
      label.className = alreadyAdded ? "exercise-choice is-already-added" : "exercise-choice";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = exercise.id;
      checkbox.checked = alreadyAdded || selectedExerciseIds.has(exercise.id);
      checkbox.disabled = alreadyAdded;
      checkbox.setAttribute(
        "aria-label",
        alreadyAdded ? `${exercise.name}, già aggiunto` : exercise.name,
      );
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          selectedExerciseIds.add(exercise.id);
        } else {
          selectedExerciseIds.delete(exercise.id);
        }
        updatePickerControls();
      });

      const details = document.createElement("span");
      details.className = "exercise-choice-details";
      const name = document.createElement("span");
      name.className = "exercise-choice-name";
      name.textContent = exercise.name;
      const equipment = document.createElement("span");
      equipment.className = "exercise-choice-equipment";
      equipment.textContent = exercise.equipment.join(" · ");
      details.append(name, equipment);
      label.append(checkbox, details);

      if (alreadyAdded) {
        const badge = document.createElement("span");
        badge.className = "exercise-choice-badge";
        badge.textContent = "Già aggiunto";
        label.append(badge);
      }

      options.append(label);
    }

    section.append(title, options);
    sections.push(section);
  }

  exercisePickerList.replaceChildren(...sections);
}

function openExercisePicker() {
  selectedExerciseIds.clear();
  exercisePickerSearch.value = "";
  renderExercisePickerList();
  updatePickerControls();
  exercisePickerDialog.showModal();
  exercisePickerSearch.focus();
}

function addSelectedExercises() {
  const additions = catalogExercises.filter(
    (exercise) =>
      selectedExerciseIds.has(exercise.id) &&
      !workingExercises.some((config) => config.exerciseId === exercise.id),
  );
  if (additions.length === 0) {
    return;
  }

  for (const exercise of additions) {
    workingExercises.push({
      id: createId(),
      exerciseId: exercise.id,
      sets: 3,
      reps: 8,
      weightKg: getDefaultWeight(exercise.id),
      restSeconds: 90,
    });
  }

  setFormStatus(
    `${additions.length} ${additions.length === 1 ? "esercizio aggiunto" : "esercizi aggiunti"} alla scheda.`,
  );
  renderPlanExercises();
  exercisePickerDialog.close();
}

function openPlanEditor(plan = null) {
  if (storageReadFailed) {
    return;
  }

  editingPlanId = plan?.id ?? null;
  workingExercises = plan
    ? plan.exercises.map((config) => ({ ...config }))
    : [];
  planEditorForm.reset();
  planEditorTitle.textContent = plan ? "Modifica scheda" : "Nuova scheda";
  planNameInput.value = plan?.name ?? "";
  planDescriptionInput.value = plan?.description ?? "";
  const selectedIconId = isWorkoutIconId(plan?.iconId) ? plan.iconId : defaultWorkoutIconId;
  planIconOptionsContainer.querySelectorAll('input[name="plan-icon"]').forEach((input) => {
    input.checked = input.value === selectedIconId;
  });
  selectedExerciseIds.clear();
  setFormStatus("");
  renderPlanExercises();
  planEditorDialog.showModal();
  planNameInput.focus();
}

function normalizeExercises() {
  for (const config of workingExercises) {
    const exercise = exerciseById.get(config.exerciseId);
    const normalized = {
      ...config,
      sets: Number(config.sets),
      reps: Number(config.reps),
      weightKg: Number(config.weightKg),
      restSeconds: Number(config.restSeconds),
    };

    if (!isValidExerciseConfig(normalized)) {
      return {
        error: `Controlla serie, ripetizioni, peso e recupero per ${exercise?.name ?? "l'esercizio"}.`,
      };
    }
  }

  return {
    exercises: workingExercises.map((config) => ({
      ...config,
      sets: Number(config.sets),
      reps: Number(config.reps),
      weightKg: Number(config.weightKg),
      restSeconds: Number(config.restSeconds),
    })),
  };
}

function getProgressionSuggestion(plan, config) {
  const recentExercise = getSessions()
    .filter((session) => session.status === "completed" && session.planId === plan.id)
    .map((session) => ({
      session,
      exercise: session.exercises.find((item) => item.exerciseId === config.exerciseId),
    }))
    .filter(({ exercise }) => exercise)
    .sort(
      (first, second) =>
        Date.parse(second.session.startedAt) - Date.parse(first.session.startedAt),
    )[0]?.exercise;

  if (
    !recentExercise ||
    recentExercise.setsTarget !== config.sets ||
    recentExercise.repsTarget !== config.reps ||
    recentExercise.weightTargetKg !== config.weightKg ||
    recentExercise.sets.length !== config.sets ||
    recentExercise.sets.some(
      (set) => typeof set.completedAt !== "string" || set.reps < config.reps,
    )
  ) {
    return null;
  }

  if (config.weightKg > 0 && config.weightKg < 500) {
    const increment = Math.max(0.5, Math.round(config.weightKg * 0.1) / 2);
    const value = Math.min(500, config.weightKg + increment);
    return value > config.weightKg
      ? { key: "weightKg", value, label: `${formatWeight(value)} kg` }
      : null;
  }

  const exercise = exerciseById.get(config.exerciseId);
  const bodyweightOnly = exercise?.equipment.some((item) =>
    item.toLocaleLowerCase("it-IT").includes("peso corporeo"),
  );
  if (config.weightKg === 0 && bodyweightOnly && config.reps < 100) {
    return {
      key: "reps",
      value: config.reps + 1,
      label: `${config.reps + 1} ripetizioni`,
    };
  }
  return null;
}

function applyProgressionSuggestion(planId, configId, suggestion) {
  const nextPlans = plans.map((plan) =>
    plan.id !== planId
      ? plan
      : {
          ...plan,
          exercises: plan.exercises.map((config) =>
            config.id === configId
              ? { ...config, [suggestion.key]: suggestion.value }
              : config,
          ),
        },
  );
  persistPlans(nextPlans);
}

function createPlanCard(plan) {
  const card = document.createElement("article");
  card.className = "plan-card";

  const heading = document.createElement("div");
  heading.className = "plan-card-heading";

  const titleBlock = document.createElement("div");
  titleBlock.className = "plan-card-title";
  const copy = document.createElement("div");
  copy.className = "plan-card-heading-copy";
  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = getWorkoutIconLabel(plan.iconId);
  const title = document.createElement("h2");
  title.textContent = plan.name;

  const totalSets = plan.exercises.reduce((total, config) => total + config.sets, 0);
  const summary = document.createElement("p");
  summary.className = "plan-card-summary";
  const summaryParts = [
    `${plan.exercises.length} ${plan.exercises.length === 1 ? "esercizio" : "esercizi"}`,
    `${totalSets} serie`,
  ];
  if (plan.exercises.length > 0) {
    summaryParts.push(`~${estimatePlanMinutes(plan)} min`);
  }
  const planSessions = getSessions().filter((session) => session.planId === plan.id);
  if (planSessions.length > 0) {
    const last = planSessions.reduce((latest, session) =>
      new Date(session.startedAt) > new Date(latest.startedAt) ? session : latest,
    );
    summaryParts.push(
      `ultima ${new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" }).format(new Date(last.startedAt))}`,
    );
  }
  summary.textContent = summaryParts.join(" · ");
  copy.append(eyebrow, title, summary);
  titleBlock.append(createWorkoutIcon(plan.iconId, "plan-card-icon"), copy);
  heading.append(titleBlock);

  card.append(heading);
  if (plan.description) {
    const description = document.createElement("p");
    description.className = "plan-card-description";
    description.textContent = plan.description;
    card.append(description);
  }

  const exerciseDetails = document.createElement("details");
  exerciseDetails.className = "plan-card-details";
  const exerciseSummary = document.createElement("summary");
  exerciseSummary.textContent = `Esercizi (${plan.exercises.length})`;
  const exerciseList = document.createElement("ul");
  exerciseList.className = "plan-card-exercises";
  for (const config of plan.exercises) {
    const exercise = exerciseById.get(config.exerciseId);
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.className = "plan-card-exercise-name";
    name.textContent = exercise.name;
    const details = document.createElement("span");
    details.className = "plan-card-exercise-details";
    const bodyweightOnly = exercise.equipment.some((item) =>
      item.toLocaleLowerCase("it-IT").includes("peso corporeo"),
    );
    const weight =
      config.weightKg === 0 && bodyweightOnly
        ? "corpo libero"
        : `${formatWeight(config.weightKg)} kg`;
    details.textContent = `${config.sets} serie · ${config.reps} rip. · ${weight} · ${config.restSeconds} s recupero`;
    item.append(name, details);
    exerciseList.append(item);
  }
  exerciseDetails.append(exerciseSummary, exerciseList);
  if (plan.exercises.length > 0) {
    card.append(exerciseDetails);
  }

  const suggestions = plan.exercises
    .map((config) => ({ config, suggestion: getProgressionSuggestion(plan, config) }))
    .filter((item) => item.suggestion);
  if (suggestions.length > 0) {
    const panel = document.createElement("details");
    panel.className = "plan-progression-suggestion";
    const panelSummary = document.createElement("summary");
    const panelTitle = document.createElement("span");
    panelTitle.className = "eyebrow";
    panelTitle.textContent =
      suggestions.length === 1 ? "1 progressione suggerita" : `${suggestions.length} progressioni suggerite`;
    const panelHint = document.createElement("span");
    panelHint.className = "plan-progression-hint";
    panelHint.textContent = "Serie completate tutte: puoi aumentare";
    panelSummary.append(panelTitle, panelHint);
    const list = document.createElement("ul");
    for (const { config, suggestion } of suggestions) {
      const exerciseName = exerciseById.get(config.exerciseId).name;
      const row = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = exerciseName;
      const applyButton = document.createElement("button");
      applyButton.className = "secondary-button";
      applyButton.type = "button";
      applyButton.textContent = suggestion.label;
      applyButton.setAttribute("aria-label", `Applica ${suggestion.label} a ${exerciseName}`);
      applyButton.addEventListener("click", () =>
        applyProgressionSuggestion(plan.id, config.id, suggestion),
      );
      row.append(name, applyButton);
      list.append(row);
    }
    panel.append(panelSummary, list);
    card.append(panel);
  }

  const actions = document.createElement("div");
  actions.className = "plan-card-actions";

  const startButton = document.createElement("button");
  startButton.className = "primary-button plan-start-button";
  startButton.type = "button";
  startButton.textContent = "Inizia allenamento";
  startButton.disabled = plan.exercises.length === 0;
  startButton.addEventListener("click", () => startWorkoutHandler(plan));

  const editButton = document.createElement("button");
  editButton.className = "secondary-button";
  editButton.type = "button";
  editButton.textContent = "Modifica";
  editButton.addEventListener("click", () => openPlanEditor(plan));

  const duplicateButton = document.createElement("button");
  duplicateButton.className = "secondary-button";
  duplicateButton.type = "button";
  duplicateButton.textContent = "Duplica";
  duplicateButton.addEventListener("click", () => duplicatePlan(plan));

  const deleteButton = document.createElement("button");
  deleteButton.className = "secondary-button plan-delete-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Elimina";
  deleteButton.addEventListener("click", () => deletePlan(plan));

  actions.append(startButton, editButton, duplicateButton, deleteButton);
  card.append(actions);
  return card;
}

function renderPlans() {
  plansEmpty.hidden = plans.length > 0;
  plansList.hidden = plans.length === 0;
  plansList.replaceChildren(...plans.map(createPlanCard));
  renderStorageMessage();
}

function duplicatePlan(plan) {
  const duplicate = {
    ...plan,
    id: createId(),
    name: `${plan.name.slice(0, 52)} (copia)`,
    exercises: plan.exercises.map((config) => ({ ...config, id: createId() })),
  };
  persistPlans([...plans, duplicate]);
}

function deletePlan(plan) {
  if (!window.confirm(`Vuoi eliminare la scheda "${plan.name}"?`)) {
    return;
  }

  persistPlans(plans.filter((savedPlan) => savedPlan.id !== plan.id));
}

function savePlan(event) {
  event.preventDefault();
  const name = planNameInput.value.trim();
  if (!name) {
    setFormStatus("Inserisci un nome per la scheda.", true);
    planNameInput.focus();
    return;
  }

  if (workingExercises.length === 0) {
    setFormStatus("Aggiungi almeno un esercizio prima di salvare.", true);
    document.querySelector("#open-exercise-picker").focus();
    return;
  }

  const normalized = normalizeExercises();
  if (normalized.error) {
    setFormStatus(normalized.error, true);
    return;
  }

  const plan = {
    id: editingPlanId ?? createId(),
    name,
    description: planDescriptionInput.value.trim(),
    iconId:
      planEditorForm.querySelector('input[name="plan-icon"]:checked')?.value ??
      defaultWorkoutIconId,
    exercises: normalized.exercises,
  };
  const nextPlans = editingPlanId
    ? plans.map((savedPlan) => (savedPlan.id === editingPlanId ? plan : savedPlan))
    : [...plans, plan];

  if (persistPlans(nextPlans)) {
    planEditorDialog.close();
  }
}

function startPickerDrag(event) {
  if (event.button !== 0 || !event.isPrimary) {
    return;
  }

  event.preventDefault();
  activePickerDrag = {
    pointerId: event.pointerId,
    startY: event.clientY,
    offset: 0,
  };
  event.currentTarget.setPointerCapture(event.pointerId);
  exercisePickerDialog.classList.add("is-dragging");
}

function movePickerDrag(event) {
  if (!activePickerDrag || event.pointerId !== activePickerDrag.pointerId) {
    return;
  }

  activePickerDrag.offset = Math.max(0, event.clientY - activePickerDrag.startY);
  exercisePickerDialog.style.transform = `translateY(${activePickerDrag.offset}px)`;
}

function finishPickerDrag(event) {
  if (!activePickerDrag || event.pointerId !== activePickerDrag.pointerId) {
    return;
  }

  const shouldClose = activePickerDrag.offset > 90;
  activePickerDrag = null;
  exercisePickerDialog.classList.remove("is-dragging");
  if (shouldClose) {
    exercisePickerDialog.close();
    return;
  }

  exercisePickerDialog.style.transform = "translateY(0)";
  window.setTimeout(() => {
    exercisePickerDialog.style.transform = "";
  }, 220);
}

export function initializePlanManager(
  exercises,
  {
    onStartWorkout = () => {},
    onPlansChange: notifyPlansChange = () => {},
    getSessions: readSessions = () => [],
  } = {},
) {
  catalogExercises = exercises;
  startWorkoutHandler = onStartWorkout;
  onPlansChange = notifyPlansChange;
  getSessions = readSessions;
  for (const exercise of exercises) {
    exerciseById.set(exercise.id, exercise);
  }

  try {
    plans = loadPlans();
  } catch (error) {
    console.error("Caricamento delle schede non riuscito.", error);
    storageReadFailed = true;
    storageMessage = "Le schede salvate non sono leggibili. Non verranno sovrascritte con una lista vuota.";
  }

  document.querySelectorAll("[data-open-plan-editor]").forEach((button) => {
    button.addEventListener("click", () => openPlanEditor());
  });
  document.querySelector("#open-exercise-picker").addEventListener("click", openExercisePicker);
  document.querySelector("#close-plan-editor").addEventListener("click", () => planEditorDialog.close());
  document.querySelector("#cancel-plan-editor").addEventListener("click", () => planEditorDialog.close());
  planEditorDialog.addEventListener("click", (event) => {
    if (event.target === planEditorDialog) {
      planEditorDialog.close();
    }
  });
  planEditorForm.addEventListener("submit", savePlan);
  exercisePickerSearch.addEventListener("input", renderExercisePickerList);
  document.querySelector("#close-exercise-picker").addEventListener("click", () => exercisePickerDialog.close());
  document.querySelector("#confirm-add-exercises").addEventListener("click", addSelectedExercises);
  exercisePickerDialog.addEventListener("click", (event) => {
    if (event.target === exercisePickerDialog) {
      exercisePickerDialog.close();
    }
  });
  exercisePickerDialog.addEventListener("close", () => {
    selectedExerciseIds.clear();
    exercisePickerDialog.classList.remove("is-dragging");
    exercisePickerDialog.style.transform = "";
    updatePickerControls();
  });
  exercisePickerDragZone.addEventListener("pointerdown", startPickerDrag);
  exercisePickerDragZone.addEventListener("pointermove", movePickerDrag);
  exercisePickerDragZone.addEventListener("pointerup", finishPickerDrag);
  exercisePickerDragZone.addEventListener("pointercancel", finishPickerDrag);

  renderPlanIconOptions();
  renderPlans();
  updatePickerControls();

  return {
    getPlans: () =>
      plans.map(({ id, name, iconId, exercises: planExercises }) => ({
        id,
        name,
        iconId,
        exercises: planExercises.map((config) => ({ ...config })),
      })),
    refresh: renderPlans,
  };
}
