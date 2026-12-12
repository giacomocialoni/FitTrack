import { createWorkoutIcon, defaultWorkoutIconId, isWorkoutIconId } from "./workout-icons.js?v=4";

const storageKey = "fittrack.workoutSessions";
const svgNamespace = "http://www.w3.org/2000/svg";
const workoutName = document.querySelector("#workout-title");
const workoutStartedAt = document.querySelector("#workout-started-at");
const workoutElapsedTime = document.querySelector("#workout-elapsed-time");
const workoutPauseButton = document.querySelector("#workout-pause");
const workoutFinishButton = document.querySelector("#workout-finish");
const workoutMessage = document.querySelector("#workout-message");
const overallProgress = document.querySelector("#workout-overall-progress");
const currentExercisePosition = document.querySelector("#workout-current-exercise-position");
const currentExerciseNavName = document.querySelector("#workout-current-exercise-name");
const exerciseNavigation = document.querySelector("#workout-exercise-list");
const previousExerciseButton = document.querySelector("#workout-previous-exercise");
const exerciseListToggleButton = document.querySelector("#workout-exercise-list-toggle");
const exerciseImage = document.querySelector("#workout-exercise-image");
const exerciseGroup = document.querySelector("#workout-exercise-group");
const exerciseName = document.querySelector("#workout-exercise-name");
const exerciseTargets = document.querySelector("#workout-exercise-targets");
const previousSession = document.querySelector("#workout-previous-session");
const setList = document.querySelector("#workout-set-list");
const restPanel = document.querySelector("#workout-rest-panel");
const restLabel = document.querySelector("#workout-rest-label");
const restCountdown = document.querySelector("#workout-rest-countdown");
const skipRestButton = document.querySelector("#workout-skip-rest");
const restRing = document.querySelector("#workout-rest-ring");
const restNext = document.querySelector("#workout-rest-next");
const restMinusButton = document.querySelector("#workout-rest-minus");
const restPlusButton = document.querySelector("#workout-rest-plus");
const summaryDialog = document.querySelector("#workout-summary-dialog");
const summaryRing = document.querySelector("#workout-summary-ring");
const summaryPercent = document.querySelector("#workout-summary-percent");
const summaryStatus = document.querySelector("#workout-summary-status");
const summaryTitle = document.querySelector("#workout-summary-title");
const summaryPlan = document.querySelector("#workout-summary-plan");
const summaryMetrics = document.querySelector("#workout-summary-metrics");
const summaryRecords = document.querySelector("#workout-summary-records");
const restAlertStorageKey = "fittrack.restAlert";
const nextExerciseButton = document.querySelector("#workout-next-exercise");
const historyEmpty = document.querySelector("#history-empty");
const historyList = document.querySelector("#session-history-list");
const historyMessage = document.querySelector("#history-message");
const historyFilterEmpty = document.querySelector("#history-filter-empty");
const historyFilterButtons = document.querySelectorAll(".history-filter-button");
const historyTotalSessions = document.querySelector("#history-total-sessions");
const historyTotalSets = document.querySelector("#history-total-sets");
const historyTotalTime = document.querySelector("#history-total-time");

let exercisesById = new Map();
let state = { version: 1, activeSession: null, history: [] };
let historyFilter = "all";
let storageUnavailable = false;
let storageError = "";
let message = "";
let openWorkoutScreen = () => {};
let onActiveSessionChange = () => {};
let onHistoryChange = () => {};
let openHistoryScreen = () => {};
let openHomeScreen = () => {};
let audioContext = null;

function createId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  const values = new Uint32Array(4);
  globalThis.crypto.getRandomValues(values);
  return Array.from(values, (value) => value.toString(16).padStart(8, "0")).join("-");
}

function isValidSet(set) {
  return (
    set !== null &&
    typeof set === "object" &&
    Number.isInteger(set.number) &&
    set.number >= 1 &&
    Number.isInteger(set.reps) &&
    set.reps >= 1 &&
    set.reps <= 100 &&
    Number.isFinite(set.weightKg) &&
    set.weightKg >= 0 &&
    set.weightKg <= 500 &&
    (set.rir === null || (Number.isInteger(set.rir) && set.rir >= 0 && set.rir <= 10)) &&
    (set.completedAt === null || typeof set.completedAt === "string")
  );
}

function isValidSession(session) {
  return (
    session !== null &&
    typeof session === "object" &&
    typeof session.id === "string" &&
    typeof session.planName === "string" &&
    (session.planIconId === undefined || isWorkoutIconId(session.planIconId)) &&
    (session.completionPercent === undefined ||
      (Number.isInteger(session.completionPercent) &&
        session.completionPercent >= 0 &&
        session.completionPercent <= 100)) &&
    typeof session.startedAt === "string" &&
    ["running", "paused", "completed", "partial"].includes(session.status) &&
    Number.isFinite(session.elapsedSeconds) &&
    session.elapsedSeconds >= 0 &&
    Array.isArray(session.exercises) &&
    session.exercises.length > 0 &&
    Number.isInteger(session.selectedExerciseIndex) &&
    session.selectedExerciseIndex >= 0 &&
    session.selectedExerciseIndex < session.exercises.length &&
    (session.restTimer === null ||
      (session.restTimer !== null &&
        typeof session.restTimer === "object" &&
        Number.isInteger(session.restTimer.durationSeconds) &&
        session.restTimer.durationSeconds > 0 &&
        (session.restTimer.completed === undefined ||
          typeof session.restTimer.completed === "boolean") &&
        (session.restTimer.endsAt === null || Number.isFinite(session.restTimer.endsAt)) &&
        (session.restTimer.remainingSeconds === null ||
          Number.isFinite(session.restTimer.remainingSeconds)))) &&
    session.exercises.every(
      (item) =>
        item !== null &&
        typeof item === "object" &&
        typeof item.exerciseId === "string" &&
        typeof item.exerciseName === "string" &&
        Number.isInteger(item.setsTarget) &&
        item.setsTarget >= 1 &&
        Array.isArray(item.sets) &&
        item.sets.length === item.setsTarget &&
        item.sets.every(isValidSet),
    )
  );
}

function loadState() {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored === null) {
      return;
    }

    const parsed = JSON.parse(stored);
    const valid =
      parsed !== null &&
      typeof parsed === "object" &&
      parsed.version === 1 &&
      Array.isArray(parsed.history) &&
      parsed.history.every(isValidSession) &&
      (parsed.activeSession === null || isValidSession(parsed.activeSession));

    if (!valid) {
      throw new Error("I dati delle sessioni salvate non hanno un formato valido.");
    }

    state = parsed;
  } catch (error) {
    console.error("Caricamento delle sessioni non riuscito.", error);
    storageUnavailable = true;
    storageError =
      "Le sessioni salvate non sono leggibili. Non verranno sovrascritte con dati vuoti.";
  }
}

function persistState(nextState = state) {
  if (storageUnavailable) {
    return false;
  }

  try {
    window.localStorage.setItem(storageKey, JSON.stringify(nextState));
  } catch (error) {
    console.error("Salvataggio della sessione non riuscito.", error);
    storageError =
      "Salvataggio non riuscito. La sessione resta aperta, ma le modifiche potrebbero non essere disponibili dopo aver chiuso l’app.";
    renderMessage();
    return false;
  }

  state = nextState;
  storageError = "";
  return true;
}

function setMessage(nextMessage = "") {
  message = nextMessage;
  renderMessage();
}

function renderMessage() {
  workoutMessage.textContent = storageError || message;
  workoutMessage.dataset.state = storageError ? "error" : "info";
}

function cloneSession(session) {
  return JSON.parse(JSON.stringify(session));
}

function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(remainder)}`
    : `${pad(minutes)}:${pad(remainder)}`;
}

function getElapsedSeconds(session, now = Date.now()) {
  if (session.status === "running" && Number.isFinite(session.runningSince)) {
    return session.elapsedSeconds + Math.max(0, Math.floor((now - session.runningSince) / 1000));
  }
  return session.elapsedSeconds;
}

function getRemainingRestSeconds(session, now = Date.now()) {
  if (!session.restTimer) {
    return 0;
  }
  if (session.status === "paused") {
    return Math.max(0, session.restTimer.remainingSeconds ?? 0);
  }
  return Math.max(0, Math.ceil((session.restTimer.endsAt - now) / 1000));
}

function getCompletedSetCount(session) {
  return session.exercises.reduce(
    (total, exercise) => total + exercise.sets.filter((set) => set.completedAt !== null).length,
    0,
  );
}

function getPlannedSetCount(session) {
  return session.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
}

export function getSessionCompletionPercent(session) {
  if (
    Number.isInteger(session.completionPercent) &&
    session.completionPercent >= 0 &&
    session.completionPercent <= 100
  ) {
    return session.completionPercent;
  }

  let plannedRepetitions = 0;
  let creditedRepetitions = 0;
  for (const exercise of session.exercises) {
    plannedRepetitions += exercise.setsTarget * exercise.repsTarget;
    for (const set of exercise.sets) {
      if (set.completedAt !== null) {
        creditedRepetitions += Math.min(set.reps, exercise.repsTarget);
      }
    }
  }

  return plannedRepetitions === 0
    ? 0
    : Math.round((creditedRepetitions / plannedRepetitions) * 100);
}

function isExerciseComplete(exercise) {
  return exercise.sets.every((set) => set.completedAt !== null);
}

function getFirstIncompleteSetIndex(exercise) {
  return exercise.sets.findIndex((set) => set.completedAt === null);
}

function getActiveExercise(session) {
  return session.exercises[session.selectedExerciseIndex] ?? session.exercises[0];
}

function getExerciseImage(exercise) {
  const media = exercise.repdbImages;
  const poses =
    media?.start && media?.peak
      ? [["Inizio", media.start], ["Picco", media.peak]]
      : media?.main || media?.peak || media?.start
        ? [["Posizione", media.main ?? media.peak ?? media.start]]
        : [];

  if (poses.length > 0) {
    const sequence = document.createElement("div");
    sequence.className = "workout-image-sequence";
    for (const [label, filename] of poses) {
      const figure = document.createElement("figure");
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
  illustration.setAttribute("role", "img");
  illustration.setAttribute("aria-label", `Schema illustrativo: ${exercise.name}`);
  const use = document.createElementNS(svgNamespace, "use");
  use.setAttribute("href", `./assets/exercise-diagrams.svg#${exercise.illustration}`);
  illustration.append(use);
  return illustration;
}

function formatWeight(weightKg, exercise) {
  const bodyweightOnly = (exercise?.equipment ?? []).some((item) =>
    item.toLocaleLowerCase("it-IT").includes("peso corporeo"),
  );
  if (weightKg === 0 && bodyweightOnly) {
    return "corpo libero";
  }
  return `${Number(weightKg).toLocaleString("it-IT", { maximumFractionDigits: 2 })} kg`;
}

function getPreviousExerciseSession(exerciseId) {
  for (const session of [...state.history].reverse()) {
    const exercise = session.exercises.find((item) => item.exerciseId === exerciseId);
    const completedSets = exercise?.sets.filter((set) => set.completedAt !== null) ?? [];
    if (completedSets.length > 0) {
      return { session, exercise, completedSets };
    }
  }
  return null;
}

function renderPreviousSession(exerciseId) {
  const previous = getPreviousExerciseSession(exerciseId);
  if (!previous) {
    previousSession.textContent = "";
    previousSession.hidden = true;
    return;
  }

  const exercise = exercisesById.get(exerciseId);
  const date = new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "short",
  }).format(new Date(previous.session.startedAt));
  const setResults = previous.completedSets
    .map((set) => {
      const rir = set.rir === null ? "" : ` · RIR ${set.rir}`;
      return `S${set.number} ${formatWeight(set.weightKg, exercise)} × ${set.reps}${rir}`;
    })
    .join(" · ");
  previousSession.textContent = `Ultima sessione · ${date} · ${setResults}`;
  previousSession.hidden = false;
}

function renderExerciseNavigation(session) {
  const completedSets = getCompletedSetCount(session);
  const plannedSets = getPlannedSetCount(session);
  overallProgress.textContent = `${completedSets}/${plannedSets} serie`;
  currentExercisePosition.textContent =
    `Esercizio ${session.selectedExerciseIndex + 1} di ${session.exercises.length}`;
  currentExerciseNavName.textContent =
    session.exercises[session.selectedExerciseIndex].exerciseName;
  exerciseNavigation.replaceChildren(
    ...session.exercises.map((exercise, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "workout-exercise-choice";
      button.classList.toggle("is-selected", index === session.selectedExerciseIndex);
      button.classList.toggle("is-complete", isExerciseComplete(exercise));
      button.setAttribute("aria-pressed", String(index === session.selectedExerciseIndex));
      button.setAttribute(
        "aria-label",
        `${exercise.exerciseName}, ${exercise.sets.filter((set) => set.completedAt !== null).length} di ${exercise.sets.length} serie completate`,
      );

      const name = document.createElement("span");
      name.className = "workout-exercise-choice-name";
      name.textContent = exercise.exerciseName;
      const progress = document.createElement("span");
      progress.className = "workout-exercise-choice-progress";
      const completed = exercise.sets.filter((set) => set.completedAt !== null).length;
      progress.textContent = isExerciseComplete(exercise)
        ? "Completato"
        : `${completed}/${exercise.sets.length} serie`;
      button.append(name, progress);
      button.addEventListener("click", () => selectExercise(index));
      return button;
    }),
  );
}

function updateSetStepperButtons(input, min, max) {
  const stepper = input.closest(".workout-set-stepper");
  if (!stepper) {
    return;
  }
  const decrement = stepper.firstElementChild;
  const increment = stepper.lastElementChild;
  const currentValue = Number(input.value);
  decrement.disabled =
    input.disabled || (Number.isFinite(currentValue) && currentValue <= min);
  increment.disabled =
    input.disabled || (Number.isFinite(currentValue) && currentValue >= max);
}

function setSetDataDisabled(data, disabled) {
  for (const input of data.querySelectorAll("input")) {
    input.disabled = disabled;
    if (input.closest(".workout-set-stepper")) {
      updateSetStepperButtons(input, Number(input.min), Number(input.max));
    }
  }
}

function createSetStepperButton(direction, labelText, input, min, max, step, exerciseIndex, setIndex, field) {
  const button = document.createElement("button");
  button.className = "plan-step-button";
  button.type = "button";
  button.textContent = direction < 0 ? "−" : "+";
  button.setAttribute(
    "aria-label",
    `${direction < 0 ? "Diminuisci" : "Aumenta"} ${labelText.toLocaleLowerCase("it-IT")} per la serie ${setIndex + 1}`,
  );
  button.addEventListener("click", () => {
    const enteredValue = Number(input.value);
    const currentValue = Number.isFinite(enteredValue) ? enteredValue : min;
    const nextValue = Math.min(max, Math.max(min, currentValue + direction * step));
    input.value = String(Number(nextValue.toFixed(2)));
    updateSetValue(exerciseIndex, setIndex, field, input);
    updateSetStepperButtons(input, min, max);
  });
  return button;
}

function createSetInput(
  labelText,
  value,
  min,
  max,
  step,
  field,
  exerciseIndex,
  setIndex,
  forceDisabled = false,
) {
  const label = document.createElement("label");
  label.className = "workout-set-field";
  const labelContent = document.createElement("span");
  labelContent.textContent = labelText;
  const input = document.createElement("input");
  input.type = "number";
  input.inputMode = step === "1" ? "numeric" : "decimal";
  input.min = String(min);
  input.max = String(max);
  input.step = step;
  input.value = value === null ? "" : String(value);
  input.setAttribute(
    "aria-label",
    `${labelText} serie ${setIndex + 1} di ${state.activeSession.exercises[exerciseIndex].exerciseName}`,
  );
  input.disabled = forceDisabled || state.activeSession.status !== "running";
  input.addEventListener("change", () => {
    updateSetValue(exerciseIndex, setIndex, field, input);
    updateSetStepperButtons(input, min, max);
  });

  if (field === "weightKg" || field === "reps") {
    const stepper = document.createElement("div");
    stepper.className = "workout-set-stepper";
    const incrementStep = 1;
    const decrement = createSetStepperButton(
      -1,
      labelText,
      input,
      min,
      max,
      incrementStep,
      exerciseIndex,
      setIndex,
      field,
    );
    const increment = createSetStepperButton(
      1,
      labelText,
      input,
      min,
      max,
      incrementStep,
      exerciseIndex,
      setIndex,
      field,
    );
    input.addEventListener("input", () => updateSetStepperButtons(input, min, max));
    input.addEventListener("change", () => updateSetStepperButtons(input, min, max));
    stepper.append(decrement, input, increment);
    label.append(labelContent, stepper);
    updateSetStepperButtons(input, min, max);
  } else {
    label.append(labelContent, input);
  }
  return label;
}

function createRirDisclosure(set, exerciseIndex, setIndex, disabled) {
  const details = document.createElement("details");
  details.className = "workout-set-rir";
  const summary = document.createElement("summary");
  summary.textContent =
    set.rir === null ? "Aggiungi RIR (facoltativo)" : `RIR: ${set.rir}`;
  const field = createSetInput(
    "Ripetizioni in riserva",
    set.rir,
    0,
    10,
    "1",
    "rir",
    exerciseIndex,
    setIndex,
    disabled,
  );
  const input = field.querySelector("input");
  input.addEventListener("change", () => {
    summary.textContent =
      input.value === "" ? "Aggiungi RIR (facoltativo)" : `RIR: ${input.value}`;
  });
  details.append(summary, field);
  return details;
}

function renderSetList(session, exercise) {
  const exerciseIndex = session.selectedExerciseIndex;
  const firstIncomplete = getFirstIncompleteSetIndex(exercise);
  const isResting = getRemainingRestSeconds(session) > 0;
  const setCards = exercise.sets.map((set, setIndex) => {
    const completed = set.completedAt !== null;
    const card = document.createElement("article");
    card.className = "workout-set-card";
    card.classList.toggle("is-complete", completed);
    card.classList.toggle("is-current", !completed && setIndex === firstIncomplete);

    const heading = document.createElement("div");
    heading.className = "workout-set-heading";
    const title = document.createElement("h3");
    title.textContent = `Serie ${set.number}`;
    const status = document.createElement("span");
    status.textContent = completed
      ? "Completata"
      : setIndex === firstIncomplete
        ? "Da eseguire"
        : "In attesa";
    heading.append(title, status);

    const fields = document.createElement("div");
    fields.className = "workout-set-fields";
    fields.append(
      createSetInput("Peso (kg)", set.weightKg, 0, 500, "any", "weightKg", exerciseIndex, setIndex),
      createSetInput(
        "Ripetizioni",
        set.reps,
        1,
        100,
        "1",
        "reps",
        exerciseIndex,
        setIndex,
      ),
    );

    const data = document.createElement("div");
    data.className = "workout-set-data";
    data.append(
      fields,
      createRirDisclosure(
        set,
        exerciseIndex,
        setIndex,
        completed || session.status !== "running",
      ),
    );

    if (completed) {
      const rir = set.rir === null ? "" : ` · RIR ${set.rir}`;
      const setSummary = document.createElement("p");
      setSummary.className = "workout-set-summary";
      setSummary.textContent =
        `${formatWeight(set.weightKg, exercisesById.get(exercise.exerciseId))} × ${set.reps} rip.${rir}`;
      data.hidden = true;

      const editButton = document.createElement("button");
      editButton.className = "secondary-button workout-set-edit";
      editButton.type = "button";
      editButton.textContent = "Modifica";
      editButton.disabled = session.status !== "running";
      editButton.addEventListener("click", () => {
        const isEditing = !data.hidden;
        if (isEditing) {
          renderWorkout();
          return;
        }
        data.hidden = false;
        setSummary.hidden = true;
        setSetDataDisabled(data, false);
        editButton.textContent = "Salva";
      });
      card.append(heading, setSummary, data, editButton);
    } else {
      const completeButton = document.createElement("button");
      completeButton.className = "primary-button workout-set-complete";
      completeButton.type = "button";
      completeButton.textContent = "Completa serie";
      completeButton.disabled =
        session.status !== "running" ||
        isResting ||
        setIndex !== firstIncomplete;
      completeButton.addEventListener("click", () => completeSet(exerciseIndex, setIndex));
      card.append(heading, data, completeButton);
    }
    return card;
  });
  setList.replaceChildren(...setCards);
}

function getNextSetLabel(session) {
  const exerciseIndex = getActiveExercise(session) && !isExerciseComplete(getActiveExercise(session))
    ? session.selectedExerciseIndex
    : findNextIncompleteExercise(session);
  const exercise = session.exercises[exerciseIndex];
  if (!exercise) {
    return "";
  }
  const setIndex = getFirstIncompleteSetIndex(exercise);
  return `Prossima: serie ${setIndex + 1} · ${exercise.exerciseName}`;
}

function renderRestTimer(session) {
  const timer = session.restTimer;
  restPanel.hidden = timer === null;
  if (!timer) {
    restPanel.classList.remove("is-finished");
    restLabel.textContent = "Recupero";
    restCountdown.textContent = "00:00";
    restNext.textContent = "";
    skipRestButton.hidden = false;
    return;
  }

  const remaining = getRemainingRestSeconds(session);
  const finished = timer.completed === true || remaining === 0;
  const duration = Math.max(1, timer.durationSeconds ?? remaining);
  restPanel.classList.toggle("is-finished", finished);
  restRing.style.setProperty("--ring-value", String(finished ? 100 : Math.min(100, (remaining / duration) * 100)));
  restLabel.textContent = finished ? "Recupero terminato" : session.status === "paused" ? "Recupero in pausa" : "Recupero";
  restCountdown.textContent = formatClock(remaining);
  restNext.textContent = getNextSetLabel(session);
  skipRestButton.hidden = finished;
}

function adjustRest(deltaSeconds) {
  const session = state.activeSession;
  if (!session?.restTimer || session.restTimer.completed) {
    return;
  }
  const nextSession = cloneSession(session);
  const timer = nextSession.restTimer;
  const remaining = getRemainingRestSeconds(session);
  const nextRemaining = Math.max(0, remaining + deltaSeconds);
  if (session.status === "paused") {
    timer.remainingSeconds = nextRemaining;
  } else {
    timer.endsAt = Date.now() + nextRemaining * 1000;
  }
  timer.durationSeconds = Math.max(nextRemaining, (timer.durationSeconds ?? 0) + deltaSeconds, 1);
  if (persistState({ ...state, activeSession: nextSession })) {
    updateTimers();
    renderRestTimer(state.activeSession);
  }
}

function isRestAlertEnabled() {
  try {
    return window.localStorage.getItem(restAlertStorageKey) !== "false";
  } catch {
    return true;
  }
}

function unlockAudio() {
  if (!isRestAlertEnabled()) {
    return;
  }
  try {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }
    audioContext ??= new AudioContextClass();
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
  } catch (error) {
    console.error("Audio non disponibile.", error);
  }
}

function playRestAlert() {
  if (!isRestAlertEnabled()) {
    return;
  }
  navigator.vibrate?.([180, 90, 180]);
  if (!audioContext || audioContext.state !== "running") {
    return;
  }
  const start = audioContext.currentTime;
  for (const [offset, frequency] of [[0, 880], [0.18, 1175]]) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.25, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.16);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.18);
  }
}

function renderWorkout() {
  const session = state.activeSession;
  if (!session) {
    workoutName.textContent = "Nessun allenamento in corso";
    workoutStartedAt.textContent = "";
    workoutElapsedTime.textContent = "00:00";
    workoutMessage.textContent =
      storageError || "Avvia una scheda per iniziare a registrare l’allenamento.";
    workoutMessage.dataset.state = storageError ? "error" : "info";
    exerciseNavigation.replaceChildren();
    exerciseNavigation.hidden = true;
    exerciseListToggleButton.hidden = true;
    exerciseListToggleButton.setAttribute("aria-expanded", "false");
    currentExercisePosition.textContent = "";
    currentExerciseNavName.textContent = "";
    exerciseImage.replaceChildren();
    exerciseGroup.textContent = "";
    exerciseName.textContent = "";
    exerciseTargets.textContent = "";
    previousSession.hidden = true;
    setList.replaceChildren();
    restPanel.hidden = true;
    previousExerciseButton.disabled = true;
    nextExerciseButton.disabled = true;
    workoutPauseButton.disabled = true;
    workoutFinishButton.disabled = true;
    return;
  }

  workoutPauseButton.disabled = storageUnavailable;
  workoutName.textContent = session.planName;
  workoutStartedAt.textContent = `Iniziato alle ${new Intl.DateTimeFormat("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(session.startedAt))}`;
  workoutElapsedTime.textContent = formatClock(getElapsedSeconds(session));
  workoutPauseButton.textContent = session.status === "paused" ? "Riprendi" : "Pausa";
  workoutPauseButton.setAttribute(
    "aria-label",
    session.status === "paused" ? "Riprendi allenamento" : "Metti in pausa l’allenamento",
  );
  workoutFinishButton.disabled = storageUnavailable;

  const exercise = getActiveExercise(session);
  const catalogExercise = exercisesById.get(exercise.exerciseId);
  exerciseListToggleButton.hidden = session.exercises.length < 2;
  previousExerciseButton.disabled = session.selectedExerciseIndex === 0;
  exerciseImage.replaceChildren(getExerciseImage(catalogExercise));
  exerciseGroup.textContent = catalogExercise.group;
  exerciseName.textContent = exercise.exerciseName;
  exerciseTargets.textContent =
    `${exercise.setsTarget} serie · ${exercise.repsTarget} ripetizioni · ${formatWeight(exercise.weightTargetKg, catalogExercise)} · ${exercise.restSeconds} s recupero`;
  renderPreviousSession(exercise.exerciseId);
  renderExerciseNavigation(session);
  renderSetList(session, exercise);
  renderRestTimer(session);
  const nextIncompleteExercise = findNextIncompleteExercise(session);
  nextExerciseButton.disabled =
    nextIncompleteExercise < 0 ||
    nextIncompleteExercise === session.selectedExerciseIndex;
  renderMessage();
}

function formatDuration(seconds) {
  if (seconds < 60) {
    return "meno di 1 min";
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours} h ${String(minutes).padStart(2, "0")} min`;
  }
  return `${minutes} min`;
}

function renderHistory() {
  const sessions = [...state.history].sort(
    (first, second) => new Date(second.endedAt).getTime() - new Date(first.endedAt).getTime(),
  );
  const completedSessions = sessions.filter((session) => session.status === "completed");
  const partialSessions = sessions.filter((session) => session.status !== "completed");
  historyTotalSessions.textContent = String(sessions.length);
  historyTotalSets.textContent = String(
    sessions.reduce((total, session) => total + getCompletedSetCount(session), 0),
  );
  const totalTrainingSeconds = sessions.reduce(
    (total, session) => total + session.elapsedSeconds,
    0,
  );
  historyTotalTime.textContent =
    sessions.length === 0
      ? "0 min"
      : totalTrainingSeconds >= 10 * 3600
        ? `${Math.round(totalTrainingSeconds / 3600)} h`
        : formatDuration(totalTrainingSeconds);
  const counts = {
    all: sessions.length,
    completed: completedSessions.length,
    partial: partialSessions.length,
  };
  for (const button of historyFilterButtons) {
    const filter = button.dataset.historyFilter;
    button.setAttribute("aria-pressed", String(filter === historyFilter));
    const label =
      filter === "all" ? "Tutti" : filter === "completed" ? "Completati" : "Parziali";
    button.textContent = `${label} (${counts[filter] ?? 0})`;
  }
  const visibleSessions =
    historyFilter === "completed"
      ? completedSessions
      : historyFilter === "partial"
        ? partialSessions
        : sessions;
  historyEmpty.hidden = sessions.length > 0;
  historyFilterEmpty.hidden = sessions.length === 0 || visibleSessions.length > 0;
  historyList.hidden = visibleSessions.length === 0;
  const monthFormatter = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric" });
  const monthCounts = new Map();
  for (const session of visibleSessions) {
    const key = monthFormatter.format(new Date(session.startedAt));
    monthCounts.set(key, (monthCounts.get(key) ?? 0) + 1);
  }
  let currentMonth = "";
  const historyNodes = [];
  for (const session of visibleSessions) {
    const monthKey = monthFormatter.format(new Date(session.startedAt));
    if (monthKey !== currentMonth) {
      currentMonth = monthKey;
      const monthHeading = document.createElement("h3");
      monthHeading.className = "history-month";
      const count = monthCounts.get(monthKey);
      const monthCount = document.createElement("span");
      monthCount.textContent = `${count} ${count === 1 ? "allenamento" : "allenamenti"}`;
      monthHeading.append(monthKey, monthCount);
      historyNodes.push(monthHeading);
    }
    historyNodes.push(createHistoryCard(session));
  }
  historyList.replaceChildren(...historyNodes);
}

function createHistoryCard(session) {
  const card = document.createElement("article");
  card.className = "session-history-card";
  const heading = document.createElement("div");
  heading.className = "session-history-heading";
  const titleBlock = document.createElement("div");
  titleBlock.className = "session-history-title";
  const title = document.createElement("h2");
  title.textContent = session.planName;
  const date = document.createElement("p");
  date.className = "session-history-date";
  date.textContent = new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(session.startedAt));
  titleBlock.append(title, date);
  const percent = getSessionCompletionPercent(session);
  const ring = document.createElement("span");
  ring.className = session.status === "completed" ? "history-ring" : "history-ring is-partial";
  ring.style.setProperty("--ring-value", String(percent));
  ring.textContent = `${percent}%`;
  ring.setAttribute(
    "aria-label",
    `${session.status === "completed" ? "Completato" : "Parziale"}, ${percent}%`,
  );
  heading.append(
    createWorkoutIcon(isWorkoutIconId(session.planIconId) ? session.planIconId : defaultWorkoutIconId, "session-history-icon"),
    titleBlock,
    ring,
  );

  const completed = getCompletedSetCount(session);
  const total = getPlannedSetCount(session);
  const metrics = document.createElement("div");
  metrics.className = "session-history-metrics";
  for (const [value, label] of [
    [formatDuration(session.elapsedSeconds), ""],
    [`${completed}/${total}`, " serie"],
    [String(session.exercises.length), session.exercises.length === 1 ? " esercizio" : " esercizi"],
  ]) {
    const metric = document.createElement("span");
    metric.className = "session-history-metric";
    const metricValue = document.createElement("strong");
    metricValue.textContent = value;
    metric.append(metricValue, label);
    metrics.append(metric);
  }

  const details = document.createElement("details");
  details.className = "session-history-details";
  const detailsSummary = document.createElement("summary");
  detailsSummary.textContent = "Esercizi e risultati";
  const exerciseList = document.createElement("ul");
  for (const exercise of session.exercises) {
    const exerciseItem = document.createElement("li");
    exerciseItem.className = "session-history-exercise";
    const exerciseTitle = document.createElement("strong");
    exerciseTitle.textContent = exercise.exerciseName;
    const completedSets = exercise.sets.filter((set) => set.completedAt !== null);
    const results =
      completedSets.length === 0
        ? "nessuna serie completata"
        : completedSets
            .map((set) => {
              const load = formatWeight(
                set.weightKg,
                exercisesById.get(exercise.exerciseId),
              );
              const rir = set.rir === null ? "" : ` · RIR ${set.rir}`;
              return `Serie ${set.number}: ${load} × ${set.reps} rip.${rir}`;
            })
            .join(" · ");
    const exerciseResults = document.createElement("span");
    exerciseResults.textContent = results;
    exerciseItem.append(exerciseTitle, exerciseResults);
    exerciseList.append(exerciseItem);
  }
  const actions = document.createElement("div");
  actions.className = "session-history-actions";
  const deleteButton = document.createElement("button");
  deleteButton.className = "secondary-button plan-delete-button session-history-delete";
  deleteButton.type = "button";
  deleteButton.textContent = "Elimina sessione";
  deleteButton.setAttribute("aria-label", `Elimina sessione ${session.planName}`);
  deleteButton.addEventListener("click", () => deleteHistorySession(session.id));
  actions.append(deleteButton);
  details.append(detailsSummary, exerciseList, actions);

  card.append(heading, metrics, details);
  return card;
}

function deleteHistorySession(sessionId) {
  const session = state.history.find((item) => item.id === sessionId);
  if (!session) {
    return;
  }

  if (!window.confirm(`Eliminare la sessione "${session.planName}"? Questa azione non può essere annullata.`)) {
    return;
  }

  const nextState = {
    ...state,
    history: state.history.filter((item) => item.id !== sessionId),
  };
  if (!persistState(nextState)) {
    historyMessage.textContent = storageError || "Impossibile eliminare la sessione.";
    historyMessage.dataset.state = "error";
    historyMessage.hidden = false;
    return;
  }

  historyMessage.textContent = `Sessione "${session.planName}" eliminata.`;
  historyMessage.dataset.state = "success";
  historyMessage.hidden = false;
  renderHistory();
  onHistoryChange();
}

function renderAll() {
  renderWorkout();
  renderHistory();
  onActiveSessionChange(state.activeSession !== null);
}

function selectExercise(index) {
  const session = state.activeSession;
  if (!session || index < 0 || index >= session.exercises.length) {
    return;
  }
  const nextSession = cloneSession(session);
  nextSession.selectedExerciseIndex = index;
  if (persistState({ ...state, activeSession: nextSession })) {
    exerciseNavigation.hidden = true;
    exerciseListToggleButton.setAttribute("aria-expanded", "false");
    setMessage("");
    renderWorkout();
  }
}

function updateSetValue(exerciseIndex, setIndex, field, input) {
  const session = state.activeSession;
  if (!session) {
    return;
  }

  const previousValue = session.exercises[exerciseIndex]?.sets[setIndex]?.[field];
  const nextSession = cloneSession(session);
  const set = nextSession.exercises[exerciseIndex]?.sets[setIndex];
  if (!set) {
    return;
  }

  const rawValue = input.value.trim();
  let value = null;
  if (!(field === "rir" && rawValue === "")) {
    value = Number(rawValue);
    const valid =
      Number.isFinite(value) &&
      (field === "weightKg"
        ? value >= 0 && value <= 500
        : field === "reps"
          ? Number.isInteger(value) && value >= 1 && value <= 100
          : Number.isInteger(value) && value >= 0 && value <= 10);
    if (!valid) {
      input.value = set[field] === null ? "" : String(set[field]);
      setMessage(
        field === "rir"
          ? "Il RIR deve essere un numero intero da 0 a 10, oppure vuoto."
          : field === "reps"
            ? "Le ripetizioni devono essere un numero intero da 1 a 100."
            : "Il peso deve essere compreso tra 0 e 500 kg.",
      );
      return;
    }
  }

  set[field] = value;
  if (persistState({ ...state, activeSession: nextSession })) {
    setMessage("");
  } else {
    input.value = previousValue === null ? "" : String(previousValue);
  }
}

function hasIncompleteSets(session) {
  return session.exercises.some((exercise) => !isExerciseComplete(exercise));
}

function completeSet(exerciseIndex, setIndex) {
  unlockAudio();
  const session = state.activeSession;
  if (!session || session.status !== "running" || getRemainingRestSeconds(session) > 0) {
    return;
  }

  const exercise = session.exercises[exerciseIndex];
  if (!exercise || getFirstIncompleteSetIndex(exercise) !== setIndex) {
    return;
  }

  const nextSession = cloneSession(session);
  const set = nextSession.exercises[exerciseIndex].sets[setIndex];
  set.completedAt = new Date().toISOString();
  const remainingInExercise = nextSession.exercises[exerciseIndex].sets.some(
    (item) => item.completedAt === null,
  );
  const remainingInSession = hasIncompleteSets(nextSession);
  if (remainingInSession && nextSession.exercises[exerciseIndex].restSeconds > 0) {
    const durationSeconds = nextSession.exercises[exerciseIndex].restSeconds;
    nextSession.restTimer = {
      durationSeconds,
      endsAt: Date.now() + durationSeconds * 1000,
      remainingSeconds: null,
      completed: false,
    };
  } else {
    nextSession.restTimer = null;
  }

  const saved = persistState({ ...state, activeSession: nextSession });
  if (!saved) {
    return;
  }

  setMessage(
    remainingInExercise
      ? "Serie registrata. Recupera e continua con la prossima serie."
      : remainingInSession
        ? "Esercizio completato. Recupera prima di passare al prossimo."
        : "Tutte le serie sono completate. Termina l’allenamento per salvarlo.",
  );
  renderWorkout();
}

function skipRest() {
  const session = state.activeSession;
  if (!session?.restTimer) {
    return;
  }
  const nextSession = cloneSession(session);
  nextSession.restTimer = null;
  if (persistState({ ...state, activeSession: nextSession })) {
    setMessage("Recupero saltato.");
    renderWorkout();
  }
}

function togglePause() {
  const session = state.activeSession;
  if (!session) {
    return;
  }

  const now = Date.now();
  const nextSession = cloneSession(session);
  if (session.status === "running") {
    nextSession.elapsedSeconds = getElapsedSeconds(session, now);
    nextSession.status = "paused";
    nextSession.runningSince = null;
    nextSession.pausedAt = new Date(now).toISOString();
    if (nextSession.restTimer) {
      nextSession.restTimer.remainingSeconds = getRemainingRestSeconds(session, now);
      nextSession.restTimer.endsAt = null;
      if (nextSession.restTimer.remainingSeconds === 0) {
        nextSession.restTimer.completed = true;
      }
    }
  } else {
    nextSession.status = "running";
    nextSession.runningSince = now;
    nextSession.pausedAt = null;
    if (nextSession.restTimer) {
      nextSession.restTimer.endsAt =
        now + nextSession.restTimer.remainingSeconds * 1000;
      nextSession.restTimer.remainingSeconds = null;
    }
  }

  if (persistState({ ...state, activeSession: nextSession })) {
    setMessage(nextSession.status === "paused" ? "Allenamento in pausa." : "Allenamento ripreso.");
    renderWorkout();
  }
}

function findNextIncompleteExercise(session) {
  const currentIndex = session.selectedExerciseIndex;
  for (let offset = 1; offset < session.exercises.length; offset += 1) {
    const index = (currentIndex + offset) % session.exercises.length;
    if (!isExerciseComplete(session.exercises[index])) {
      return index;
    }
  }
  return !isExerciseComplete(session.exercises[currentIndex]) ? currentIndex : -1;
}

function goToNextExercise() {
  const session = state.activeSession;
  if (!session) {
    return;
  }
  const nextIndex = findNextIncompleteExercise(session);
  if (nextIndex < 0) {
    setMessage("Tutti gli esercizi sono completati.");
    return;
  }
  selectExercise(nextIndex);
}

function goToPreviousExercise() {
  const session = state.activeSession;
  if (!session || session.selectedExerciseIndex === 0) {
    return;
  }
  selectExercise(session.selectedExerciseIndex - 1);
}

function finishSession() {
  const session = state.activeSession;
  if (!session) {
    return;
  }

  const incomplete = hasIncompleteSets(session);
  if (
    incomplete &&
    !window.confirm("Ci sono serie non completate. Vuoi terminare e salvare l’allenamento come parziale?")
  ) {
    return;
  }

  const now = Date.now();
  const finishedSession = cloneSession(session);
  finishedSession.elapsedSeconds = getElapsedSeconds(session, now);
  finishedSession.planIconId = isWorkoutIconId(finishedSession.planIconId)
    ? finishedSession.planIconId
    : defaultWorkoutIconId;
  finishedSession.status = incomplete ? "partial" : "completed";
  finishedSession.endedAt = new Date(now).toISOString();
  finishedSession.runningSince = null;
  finishedSession.pausedAt = null;
  finishedSession.restTimer = null;
  finishedSession.completionPercent = getSessionCompletionPercent(finishedSession);

  const nextState = {
    ...state,
    activeSession: null,
    history: [...state.history, finishedSession],
  };
  if (!persistState(nextState)) {
    return;
  }

  onHistoryChange();
  setMessage("");
  renderAll();
  showSummary(finishedSession);
}

function getSessionVolume(session) {
  return session.exercises.reduce(
    (total, exercise) =>
      total +
      exercise.sets
        .filter((set) => set.completedAt !== null)
        .reduce((sum, set) => sum + set.weightKg * set.reps, 0),
    0,
  );
}

function getNewRecords(session) {
  const records = [];
  for (const exercise of session.exercises) {
    const completed = exercise.sets.filter((set) => set.completedAt !== null && set.weightKg > 0);
    if (completed.length === 0) {
      continue;
    }
    const best = completed.reduce((top, set) =>
      set.weightKg > top.weightKg || (set.weightKg === top.weightKg && set.reps > top.reps) ? set : top,
    );
    let previousBest = null;
    for (const previous of state.history) {
      if (previous.id === session.id) {
        continue;
      }
      for (const item of previous.exercises) {
        if (item.exerciseId !== exercise.exerciseId) {
          continue;
        }
        for (const set of item.sets) {
          if (set.completedAt !== null && (previousBest === null || set.weightKg > previousBest)) {
            previousBest = set.weightKg;
          }
        }
      }
    }
    if (previousBest !== null && best.weightKg > previousBest) {
      records.push({ exercise, set: best, previousBest });
    }
  }
  return records;
}

function showSummary(session) {
  if (!summaryDialog) {
    openHistoryScreen();
    return;
  }
  const percent = getSessionCompletionPercent(session);
  const completed = session.status === "completed";
  summaryRing.style.setProperty("--ring-value", "0");
  summaryPercent.textContent = `${percent}%`;
  summaryStatus.textContent = completed ? "Allenamento completato" : "Allenamento salvato come parziale";
  summaryTitle.textContent = completed ? "Ottimo lavoro" : percent >= 50 ? "Buona sessione" : "Ogni serie conta";
  summaryPlan.textContent = session.planName;

  const volume = getSessionVolume(session);
  const metrics = [
    ["Durata", session.elapsedSeconds < 60 ? "< 1 min" : formatDuration(session.elapsedSeconds)],
    ["Serie", `${getCompletedSetCount(session)}/${getPlannedSetCount(session)}`],
    ["Volume", volume > 0 ? `${Math.round(volume).toLocaleString("it-IT")} kg` : "—"],
    ["Esercizi", String(session.exercises.filter((exercise) => exercise.sets.some((set) => set.completedAt !== null)).length)],
  ];
  summaryMetrics.replaceChildren(
    ...metrics.map(([label, value]) => {
      const metric = document.createElement("div");
      metric.className = "summary-metric";
      const name = document.createElement("span");
      name.textContent = label;
      const amount = document.createElement("strong");
      amount.textContent = value;
      metric.append(name, amount);
      return metric;
    }),
  );

  const records = getNewRecords(session);
  summaryRecords.hidden = records.length === 0;
  if (records.length > 0) {
    const heading = document.createElement("h3");
    heading.textContent = records.length === 1 ? "Nuovo record" : `${records.length} nuovi record`;
    summaryRecords.replaceChildren(
      heading,
      ...records.map(({ exercise, set, previousBest }) => {
        const line = document.createElement("p");
        const name = document.createElement("strong");
        name.textContent = exercise.exerciseName;
        const catalogExercise = exercisesById.get(exercise.exerciseId);
        line.append(
          name,
          ` · ${formatWeight(set.weightKg, catalogExercise)} × ${set.reps} (prima ${formatWeight(previousBest, catalogExercise)})`,
        );
        return line;
      }),
    );
  }

  openHomeScreen();
  summaryDialog.showModal();
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => summaryRing.style.setProperty("--ring-value", String(percent)));
  });
}

function startSession(plan) {
  if (storageUnavailable) {
    setMessage(storageError);
    openWorkoutScreen();
    return;
  }
  if (state.activeSession) {
    setMessage(
      `Hai già un allenamento in corso (${state.activeSession.planName}). Riprendi o termina quello prima di avviarne un altro.`,
    );
    openWorkoutScreen();
    return;
  }

  const planExercises = plan.exercises.map((config) => {
    const exercise = exercisesById.get(config.exerciseId);
    return {
      exerciseId: config.exerciseId,
      exerciseName: exercise.name,
      group: exercise.group,
      setsTarget: config.sets,
      repsTarget: config.reps,
      weightTargetKg: config.weightKg,
      restSeconds: config.restSeconds,
      sets: Array.from({ length: config.sets }, (_, index) => ({
        number: index + 1,
        reps: config.reps,
        weightKg: config.weightKg,
        rir: null,
        completedAt: null,
      })),
    };
  });
  const now = Date.now();
  const session = {
    id: createId(),
    planId: plan.id,
    planName: plan.name,
    planIconId: isWorkoutIconId(plan.iconId) ? plan.iconId : defaultWorkoutIconId,
    startedAt: new Date(now).toISOString(),
    endedAt: null,
    elapsedSeconds: 0,
    runningSince: now,
    pausedAt: null,
    status: "running",
    selectedExerciseIndex: 0,
    restTimer: null,
    exercises: planExercises,
  };

  if (persistState({ ...state, activeSession: session })) {
    setMessage("");
    renderAll();
    openWorkoutScreen();
  } else {
    setMessage(storageError);
    openWorkoutScreen();
  }
}

function resumeSession() {
  if (!state.activeSession) {
    return;
  }
  renderWorkout();
  openWorkoutScreen();
}

function updateTimers() {
  const session = state.activeSession;
  if (!session) {
    return;
  }

  workoutElapsedTime.textContent = formatClock(getElapsedSeconds(session));
  if (
    session.restTimer &&
    getRemainingRestSeconds(session) === 0 &&
    session.status === "running" &&
    session.restTimer.completed !== true
  ) {
    const nextSession = cloneSession(session);
    nextSession.restTimer.completed = true;
    playRestAlert();
    if (persistState({ ...state, activeSession: nextSession })) {
      setMessage("Recupero terminato. Quando sei pronto, continua con la prossima serie.");
      renderWorkout();
    } else {
      state = { ...state, activeSession: nextSession };
      setMessage("Recupero terminato. Quando sei pronto, continua con la prossima serie.");
      renderWorkout();
    }
    return;
  }

  renderRestTimer(session);
}

export function initializeWorkoutSession(exercises, options = {}) {
  exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  openWorkoutScreen = options.openWorkoutScreen ?? (() => {});
  onActiveSessionChange = options.onActiveSessionChange ?? (() => {});
  onHistoryChange = options.onHistoryChange ?? (() => {});
  openHistoryScreen = options.openHistoryScreen ?? (() => {});
  openHomeScreen = options.openHomeScreen ?? (() => {});
  for (const button of historyFilterButtons) {
    button.addEventListener("click", () => {
      historyFilter = button.dataset.historyFilter;
      renderHistory();
    });
  }
  loadState();

  workoutPauseButton.addEventListener("click", togglePause);
  workoutFinishButton.addEventListener("click", finishSession);
  skipRestButton.addEventListener("click", skipRest);
  restMinusButton.addEventListener("click", () => adjustRest(-15));
  restPlusButton.addEventListener("click", () => adjustRest(15));
  if (summaryDialog) {
    document.querySelector("#workout-summary-close").addEventListener("click", () => {
      summaryDialog.close();
    });
    document.querySelector("#workout-summary-history").addEventListener("click", () => {
      summaryDialog.close();
      openHistoryScreen();
    });
  }
  nextExerciseButton.addEventListener("click", goToNextExercise);
  previousExerciseButton.addEventListener("click", goToPreviousExercise);
  exerciseListToggleButton.addEventListener("click", () => {
    exerciseNavigation.hidden = !exerciseNavigation.hidden;
    exerciseListToggleButton.setAttribute(
      "aria-expanded",
      String(!exerciseNavigation.hidden),
    );
  });
  document.addEventListener("visibilitychange", updateTimers);

  renderAll();
  updateTimers();
  window.setInterval(updateTimers, 1000);

  return {
    start: startSession,
    resume: resumeSession,
    hasActiveSession: () => state.activeSession !== null,
    getActiveSummary: () => {
      const session = state.activeSession;
      if (!session) {
        return null;
      }
      return {
        planName: session.planName,
        planIconId: isWorkoutIconId(session.planIconId) ? session.planIconId : defaultWorkoutIconId,
        status: session.status,
        elapsedSeconds: getElapsedSeconds(session),
        completedSets: getCompletedSetCount(session),
        plannedSets: getPlannedSetCount(session),
        restRemainingSeconds: session.restTimer ? getRemainingRestSeconds(session) : null,
        restDurationSeconds: session.restTimer?.durationSeconds ?? 0,
        restCompleted: session.restTimer?.completed === true,
      };
    },
    getHistory: () =>
      state.history.map((session) => ({
        ...cloneSession(session),
        planIconId: isWorkoutIconId(session.planIconId)
          ? session.planIconId
          : defaultWorkoutIconId,
        completionPercent: getSessionCompletionPercent(session),
      })),
  };
}
