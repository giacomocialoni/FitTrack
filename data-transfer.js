import {
  defaultWorkoutIconId,
  isWorkoutIconId,
  workoutIconOptions,
} from "./workout-icons.js?v=4";

const storageKeys = {
  plans: "fittrack.workoutPlans",
  sessions: "fittrack.workoutSessions",
  bodyWeight: "fittrack.bodyWeightEntries",
  recovery: "fittrack.recoveryCheckins",
  creatine: "fittrack.creatineLog",
  accentTheme: "fittrack.accentTheme",
  colorMode: "fittrack.colorMode",
  highContrast: "fittrack.highContrast",
  reduceMotion: "fittrack.reduceMotion",
  restDays: "fittrack.restDays",
  weeklyGoal: "fittrack.weeklyGoal",
  restAlert: "fittrack.restAlert",
};
const themes = new Set(["lime", "blue", "red", "mono"]);
const colorModes = new Set(["dark", "light", "system"]);

function downloadJson(filename, data) {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readStoredJson(key, fallback) {
  const value = window.localStorage.getItem(key);
  if (value === null) {
    return fallback;
  }
  try {
    return JSON.parse(value);
  } catch {
    throw new Error("I dati già presenti sul dispositivo non sono leggibili; non sono stati modificati.");
  }
}

function isValidPlanExercise(config, exerciseIds) {
  return (
    config !== null &&
    typeof config === "object" &&
    typeof config.id === "string" &&
    config.id.length > 0 &&
    typeof config.exerciseId === "string" &&
    exerciseIds.has(config.exerciseId) &&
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

function isValidPlan(plan, exerciseIds) {
  if (
    plan === null ||
    typeof plan !== "object" ||
    typeof plan.id !== "string" ||
    plan.id.length === 0 ||
    typeof plan.name !== "string" ||
    plan.name.trim().length === 0 ||
    plan.name.length > 60 ||
    typeof plan.description !== "string" ||
    plan.description.length > 240 ||
    !Array.isArray(plan.exercises) ||
    plan.exercises.length === 0 ||
    (plan.iconId !== undefined && !isWorkoutIconId(plan.iconId))
  ) {
    return false;
  }

  const configIds = plan.exercises.map((config) => config?.id);
  return (
    new Set(configIds).size === configIds.length &&
    plan.exercises.every((config) => isValidPlanExercise(config, exerciseIds))
  );
}

function defaultWeightFor(exerciseId, exerciseById) {
  const equipment = exerciseById.get(exerciseId)?.equipment.join(" ").toLocaleLowerCase("it-IT") ?? "";
  if (equipment.includes("bilanciere da 10 kg")) {
    return 10;
  }
  if (equipment.includes("manubri da 2 kg") || equipment.includes("manubrio da 2 kg")) {
    return 2;
  }
  return 0;
}

function isLegacyPlan(plan, exerciseIds) {
  if (
    plan === null ||
    typeof plan !== "object" ||
    typeof plan.id !== "string" ||
    plan.id.length === 0 ||
    typeof plan.name !== "string" ||
    plan.name.trim().length === 0 ||
    plan.name.length > 60 ||
    typeof plan.description !== "string" ||
    plan.description.length > 240 ||
    !Array.isArray(plan.exercises) ||
    plan.exercises.length === 0
  ) {
    return false;
  }
  const configIds = plan.exercises.map((config) => config?.id);
  return (
    new Set(configIds).size === configIds.length &&
    plan.exercises.every(
      (config) =>
        config !== null &&
        typeof config === "object" &&
        typeof config.id === "string" &&
        config.id.length > 0 &&
        typeof config.exerciseId === "string" &&
        exerciseIds.has(config.exerciseId) &&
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
        config.restSeconds <= 3600,
    )
  );
}

function migrateLegacyPlan(plan, exerciseById) {
  return {
    ...plan,
    iconId: isWorkoutIconId(plan.iconId) ? plan.iconId : defaultWorkoutIconId,
    exercises: plan.exercises.map((config) => ({
      id: config.id,
      exerciseId: config.exerciseId,
      sets: config.sets,
      reps: config.repsMin,
      weightKg: defaultWeightFor(config.exerciseId, exerciseById),
      restSeconds: config.restSeconds,
    })),
  };
}

function normalizeStoredPlans(plans, exerciseIds, exerciseById) {
  if (!Array.isArray(plans) || new Set(plans.map((plan) => plan?.id)).size !== plans.length) {
    throw new Error("Le schede già presenti sul dispositivo non hanno un formato valido.");
  }
  if (plans.every((plan) => isValidPlan(plan, exerciseIds))) {
    return plans;
  }
  if (plans.every((plan) => isLegacyPlan(plan, exerciseIds))) {
    return plans.map((plan) => migrateLegacyPlan(plan, exerciseById));
  }
  throw new Error("Le schede già presenti sul dispositivo non hanno un formato valido.");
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

function isValidSessionState(state) {
  return (
    state !== null &&
    typeof state === "object" &&
    state.version === 1 &&
    Array.isArray(state.history) &&
    new Set(state.history.map((session) => session?.id)).size === state.history.length &&
    state.history.every(isValidSession) &&
    (state.activeSession === null || isValidSession(state.activeSession))
  );
}

function isValidBodyWeightEntry(entry) {
  return (
    entry !== null &&
    typeof entry === "object" &&
    typeof entry.id === "string" &&
    typeof entry.measuredAt === "string" &&
    Number.isFinite(Date.parse(entry.measuredAt)) &&
    Number.isFinite(entry.weightKg) &&
    entry.weightKg > 0 &&
    entry.weightKg <= 500
  );
}

function isValidBodyWeightState(state) {
  return (
    state !== null &&
    typeof state === "object" &&
    state.version === 1 &&
    Array.isArray(state.entries) &&
    new Set(state.entries.map((entry) => entry?.id)).size === state.entries.length &&
    state.entries.every(isValidBodyWeightEntry)
  );
}

function isValidRecoveryDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidRecoveryEntry(entry) {
  return (
    entry !== null &&
    typeof entry === "object" &&
    typeof entry.id === "string" &&
    typeof entry.date === "string" &&
    isValidRecoveryDate(entry.date) &&
    (entry.sleepHours === undefined ||
      (Number.isFinite(entry.sleepHours) &&
        entry.sleepHours >= 0 &&
        entry.sleepHours <= 16)) &&
    Number.isInteger(entry.energy) &&
    entry.energy >= 1 &&
    entry.energy <= 5 &&
    Number.isInteger(entry.soreness) &&
    entry.soreness >= 1 &&
    entry.soreness <= 5 &&
    typeof entry.savedAt === "string" &&
    Number.isFinite(Date.parse(entry.savedAt))
  );
}

function isValidCreatineState(state) {
  return (
    state !== null &&
    typeof state === "object" &&
    state.version === 1 &&
    Array.isArray(state.dates) &&
    state.dates.every((date) => typeof date === "string" && isValidRecoveryDate(date)) &&
    new Set(state.dates).size === state.dates.length
  );
}

function isValidRecoveryState(state) {
  return (
    state !== null &&
    typeof state === "object" &&
    state.version === 1 &&
    Array.isArray(state.entries) &&
    new Set(state.entries.map((entry) => entry?.id)).size === state.entries.length &&
    new Set(state.entries.map((entry) => entry?.date)).size === state.entries.length &&
    state.entries.every(isValidRecoveryEntry)
  );
}

function isValidPreferences(preferences) {
  return (
    preferences !== null &&
    typeof preferences === "object" &&
    preferences.version === 1 &&
    themes.has(preferences.accentTheme) &&
    (preferences.colorMode === undefined || colorModes.has(preferences.colorMode)) &&
    (preferences.weeklyGoal === undefined ||
      (Number.isInteger(preferences.weeklyGoal) && preferences.weeklyGoal >= 1 && preferences.weeklyGoal <= 7)) &&
    (preferences.restAlert === undefined || typeof preferences.restAlert === "boolean") &&
    typeof preferences.highContrast === "boolean" &&
    typeof preferences.reduceMotion === "boolean" &&
    Array.isArray(preferences.restDays) &&
    preferences.restDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    new Set(preferences.restDays).size === preferences.restDays.length
  );
}

function parseImport(data, exerciseIds) {
  if (data?.format === "fittrack-workout-plans" && data.version === 1) {
    if (
      !Array.isArray(data.plans) ||
      new Set(data.plans.map((plan) => plan?.id)).size !== data.plans.length ||
      !data.plans.every((plan) => isValidPlan(plan, exerciseIds))
    ) {
      throw new Error("Il file non contiene schede FitTrack valide o usa ID esercizio sconosciuti.");
    }
    return {
      plans: data.plans,
      sessions: null,
      bodyWeight: null,
      recovery: null,
      creatine: null,
      preferences: null,
    };
  }

  if (data?.format !== "fittrack-backup" || data.version !== 1) {
    throw new Error("Formato non riconosciuto. Seleziona un backup FitTrack o un file di schede FitTrack.");
  }

  if (
    !Array.isArray(data.plans) ||
    new Set(data.plans.map((plan) => plan?.id)).size !== data.plans.length ||
    !data.plans.every((plan) => isValidPlan(plan, exerciseIds)) ||
    !isValidSessionState(data.sessions) ||
    !isValidBodyWeightState(data.bodyWeight) ||
    (data.recovery !== undefined && !isValidRecoveryState(data.recovery)) ||
    (data.creatine !== undefined && !isValidCreatineState(data.creatine)) ||
    (data.preferences !== undefined && !isValidPreferences(data.preferences))
  ) {
    throw new Error("Il backup è incompleto o contiene dati non validi.");
  }

  return {
    plans: data.plans,
    sessions: data.sessions,
    bodyWeight: data.bodyWeight,
    recovery: data.recovery ?? { version: 1, entries: [] },
    creatine: data.creatine ?? { version: 1, dates: [] },
    preferences: data.preferences ?? null,
  };
}

function mergeById(existing, imported) {
  const ids = new Set(existing.map((item) => item.id));
  const additions = imported.filter((item) => !ids.has(item.id));
  return { values: [...existing, ...additions], added: additions.length };
}

function mergeRecoveryByDate(existing, imported) {
  const dates = new Set(existing.map((entry) => entry.date));
  const additions = imported.filter((entry) => !dates.has(entry.date));
  return { values: [...existing, ...additions], added: additions.length };
}

function mergeCreatineDates(existing, imported) {
  const dates = new Set(existing);
  const additions = imported.filter((date) => !dates.has(date));
  return {
    values: [...dates, ...additions].sort(),
    added: additions.length,
  };
}

function readPreferences() {
  const accentTheme = window.localStorage.getItem(storageKeys.accentTheme);
  const colorMode = window.localStorage.getItem(storageKeys.colorMode);
  const highContrast = window.localStorage.getItem(storageKeys.highContrast);
  const reduceMotion = window.localStorage.getItem(storageKeys.reduceMotion);
  const restDaysState = readStoredJson(storageKeys.restDays, { version: 1, days: [] });
  const weeklyGoalValue = window.localStorage.getItem(storageKeys.weeklyGoal);
  const weeklyGoal = weeklyGoalValue === null ? null : Number(weeklyGoalValue);
  const restAlert = window.localStorage.getItem(storageKeys.restAlert);
  if (
    (weeklyGoal !== null && !(Number.isInteger(weeklyGoal) && weeklyGoal >= 1 && weeklyGoal <= 7)) ||
    (restAlert !== null && !["true", "false"].includes(restAlert)) ||
    (accentTheme !== null && !themes.has(accentTheme)) ||
    (colorMode !== null && !colorModes.has(colorMode)) ||
    (highContrast !== null && !["true", "false"].includes(highContrast)) ||
    (reduceMotion !== null && !["true", "false"].includes(reduceMotion)) ||
    restDaysState?.version !== 1 ||
    !Array.isArray(restDaysState.days) ||
    !restDaysState.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) ||
    new Set(restDaysState.days).size !== restDaysState.days.length
  ) {
    throw new Error("Le preferenze già presenti sul dispositivo non sono leggibili; non sono state modificate.");
  }

  return {
    value: {
      version: 1,
      accentTheme: accentTheme ?? "lime",
      colorMode: colorMode ?? "dark",
      highContrast: highContrast === "true",
      reduceMotion: reduceMotion === "true",
      restDays: restDaysState.days,
      weeklyGoal: weeklyGoal ?? 3,
      restAlert: restAlert !== "false",
    },
    stored: {
      accentTheme: accentTheme !== null,
      colorMode: colorMode !== null,
      highContrast: highContrast !== null,
      reduceMotion: reduceMotion !== null,
      restDays: window.localStorage.getItem(storageKeys.restDays) !== null,
      weeklyGoal: weeklyGoal !== null,
      restAlert: restAlert !== null,
    },
  };
}

function mergePreferences(current, imported) {
  return {
    version: 1,
    accentTheme: current.stored.accentTheme
      ? current.value.accentTheme
      : imported.accentTheme,
    colorMode: current.stored.colorMode
      ? current.value.colorMode
      : imported.colorMode ?? current.value.colorMode,
    highContrast: current.stored.highContrast
      ? current.value.highContrast
      : imported.highContrast,
    reduceMotion: current.stored.reduceMotion
      ? current.value.reduceMotion
      : imported.reduceMotion,
    restDays: current.stored.restDays ? current.value.restDays : imported.restDays,
    weeklyGoal: current.stored.weeklyGoal
      ? current.value.weeklyGoal
      : imported.weeklyGoal ?? current.value.weeklyGoal,
    restAlert: current.stored.restAlert
      ? current.value.restAlert
      : imported.restAlert ?? current.value.restAlert,
  };
}

function readCurrentData(exerciseIds, exerciseById) {
  const plans = normalizeStoredPlans(
    readStoredJson(storageKeys.plans, []),
    exerciseIds,
    exerciseById,
  );
  const sessions = readStoredJson(storageKeys.sessions, {
    version: 1,
    activeSession: null,
    history: [],
  });
  const bodyWeight = readStoredJson(storageKeys.bodyWeight, { version: 1, entries: [] });
  const recovery = readStoredJson(storageKeys.recovery, { version: 1, entries: [] });
  const creatine = readStoredJson(storageKeys.creatine, { version: 1, dates: [] });
  const preferences = readPreferences();
  if (!isValidSessionState(sessions)) {
    throw new Error("Lo storico già presente sul dispositivo non è leggibile; non è stato modificato.");
  }
  if (!isValidBodyWeightState(bodyWeight)) {
    throw new Error("I dati del peso già presenti sul dispositivo non sono leggibili; non sono stati modificati.");
  }
  if (!isValidRecoveryState(recovery)) {
    throw new Error("I check-in già presenti sul dispositivo non sono leggibili; non sono stati modificati.");
  }
  if (!isValidCreatineState(creatine)) {
    throw new Error("Il registro della creatina già presente sul dispositivo non è leggibile; non è stato modificato.");
  }
  return {
    plans,
    sessions,
    bodyWeight,
    recovery,
    creatine,
    preferences: preferences.value,
    preferenceStorage: preferences.stored,
  };
}

function persistImportedData(nextData) {
  const values = [
    [storageKeys.plans, nextData.plans],
    [storageKeys.sessions, nextData.sessions],
    [storageKeys.bodyWeight, nextData.bodyWeight],
    [storageKeys.recovery, nextData.recovery],
    [storageKeys.creatine, nextData.creatine],
  ];
  if (nextData.preferences) {
    values.push(
      [storageKeys.accentTheme, nextData.preferences.accentTheme, false],
      [storageKeys.colorMode, nextData.preferences.colorMode, false],
      [storageKeys.highContrast, String(nextData.preferences.highContrast), false],
      [storageKeys.reduceMotion, String(nextData.preferences.reduceMotion), false],
      [
        storageKeys.restDays,
        JSON.stringify({ version: 1, days: nextData.preferences.restDays }),
        false,
      ],
      [storageKeys.weeklyGoal, String(nextData.preferences.weeklyGoal), false],
      [storageKeys.restAlert, String(nextData.preferences.restAlert), false],
    );
  }
  const previous = values.map(([key]) => [key, window.localStorage.getItem(key)]);

  try {
    for (const [key, value, serialize = true] of values) {
      window.localStorage.setItem(key, serialize ? JSON.stringify(value) : value);
    }
  } catch (error) {
    for (const [key, value] of previous) {
      try {
        if (value === null) {
          window.localStorage.removeItem(key);
        } else {
          window.localStorage.setItem(key, value);
        }
      } catch (rollbackError) {
        console.error("Ripristino dei dati dopo un'importazione non riuscita.", rollbackError);
      }
    }
    throw error;
  }
}

function setTransferStatus(message, isError = false) {
  for (const status of document.querySelectorAll("[data-data-transfer-status]")) {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "success";
    status.hidden = message.length === 0;
  }
}

function createPlanImportGuide(exampleExercise) {
  return {
    format: "fittrack-workout-plans",
    version: 1,
    aiPrompt:
      "Crea una o più schede FitTrack usando questo catalogo. Restituisci solo un JSON valido nel formato dell'esempio. Per exerciseId usa esclusivamente gli id presenti in exercises; non inventare né modificare gli id. Imposta serie, ripetizioni, peso in kg e recupero in secondi rispettando i limiti indicati.",
    fields: {
      plan: {
        id: "Stringa univoca per la scheda.",
        name: "Nome obbligatorio, massimo 60 caratteri.",
        description: "Stringa, massimo 240 caratteri; usa una stringa vuota se non serve.",
        iconId: "Facoltativo; deve essere uno degli availableIconIds.",
        exercises: "Almeno un esercizio.",
      },
      exercise: {
        id: "Stringa univoca all'interno della scheda.",
        exerciseId: "Deve corrispondere esattamente a uno degli id in exercises[].id.",
        sets: "Intero da 1 a 20.",
        reps: "Intero da 1 a 100.",
        weightKg: "Numero da 0 a 500.",
        restSeconds: "Intero da 0 a 3600.",
      },
    },
    availableIconIds: workoutIconOptions.map(({ id }) => id),
    example: {
      format: "fittrack-workout-plans",
      version: 1,
      plans: [
        {
          id: "scheda-esempio",
          name: "Full body",
          description: "",
          iconId: "full-body",
          exercises: [
            {
              id: "esercizio-esempio-1",
              exerciseId: exampleExercise.id,
              sets: 3,
              reps: 10,
              weightKg: 2,
              restSeconds: 90,
            },
          ],
        },
      ],
    },
  };
}

export function initializeDataTransfer(exercises) {
  const exerciseIds = new Set(exercises.map((exercise) => exercise.id));
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const fileInput = document.querySelector("#import-plans-file");

  document.querySelector("#export-exercises-button").addEventListener("click", () => {
    downloadJson("fittrack-catalogo-esercizi.json", {
      format: "fittrack-exercise-catalog",
      version: 1,
      exportedAt: new Date().toISOString(),
      exercises,
      planImportGuide: createPlanImportGuide(exercises[0]),
    });
  });

  document.querySelector("#export-plans-button").addEventListener("click", () => {
    try {
      const { plans } = readCurrentData(exerciseIds, exerciseById);
      downloadJson("fittrack-schede.json", {
        format: "fittrack-workout-plans",
        version: 1,
        exportedAt: new Date().toISOString(),
        plans,
      });
      setTransferStatus("");
    } catch (error) {
      console.error("Esportazione delle schede non riuscita.", error);
      setTransferStatus(error.message || "Impossibile esportare le schede.", true);
    }
  });

  document.querySelector("#export-backup-button").addEventListener("click", () => {
    try {
      const data = readCurrentData(exerciseIds, exerciseById);
      downloadJson("fittrack-backup.json", {
        format: "fittrack-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        plans: data.plans,
        sessions: data.sessions,
        bodyWeight: data.bodyWeight,
        recovery: data.recovery,
        creatine: data.creatine,
        preferences: data.preferences,
      });
      setTransferStatus("");
    } catch (error) {
      console.error("Esportazione del backup non riuscita.", error);
      setTransferStatus("Impossibile creare il backup: i dati locali non sono leggibili.", true);
    }
  });

  document.querySelector("#import-plans-button").addEventListener("click", () => {
    setTransferStatus("");
    fileInput.click();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) {
      return;
    }

    try {
      let fileData;
      try {
        fileData = JSON.parse(await file.text());
      } catch {
        throw new Error("Il file selezionato non contiene JSON valido.");
      }
      const imported = parseImport(fileData, exerciseIds);
      const current = readCurrentData(exerciseIds, exerciseById);
      const plans = mergeById(current.plans, imported.plans);
      const history = imported.sessions
        ? mergeById(current.sessions.history, imported.sessions.history)
        : { values: current.sessions.history, added: 0 };
      const bodyWeight = imported.bodyWeight
        ? mergeById(current.bodyWeight.entries, imported.bodyWeight.entries)
        : { values: current.bodyWeight.entries, added: 0 };
      const recovery = imported.recovery
        ? mergeRecoveryByDate(current.recovery.entries, imported.recovery.entries)
        : { values: current.recovery.entries, added: 0 };
      const creatine = imported.creatine
        ? mergeCreatineDates(current.creatine.dates, imported.creatine.dates)
        : { values: current.creatine.dates, added: 0 };
      const preferences = imported.preferences
        ? mergePreferences(
            { value: current.preferences, stored: current.preferenceStorage },
            imported.preferences,
          )
        : null;
      const preferencesChanged =
        preferences !== null &&
        JSON.stringify(preferences) !== JSON.stringify(current.preferences);
      const activeSessionAdded =
        current.sessions.activeSession === null &&
        imported.sessions?.activeSession !== null &&
        imported.sessions?.activeSession !== undefined;
      const activeSessionConflict =
        current.sessions.activeSession !== null &&
        imported.sessions?.activeSession !== null &&
        imported.sessions?.activeSession !== undefined;
      const nextSessions = {
        version: 1,
        activeSession:
          current.sessions.activeSession ?? imported.sessions?.activeSession ?? null,
        history: history.values,
      };
      persistImportedData({
        plans: plans.values,
        sessions: nextSessions,
        bodyWeight: { version: 1, entries: bodyWeight.values },
        recovery: { version: 1, entries: recovery.values },
        creatine: { version: 1, dates: creatine.values },
        preferences,
      });

      const importedCount =
        plans.added +
        history.added +
        bodyWeight.added +
        recovery.added +
        creatine.added +
        Number(activeSessionAdded) +
        Number(preferencesChanged);
      if (importedCount === 0) {
        setTransferStatus(
          activeSessionConflict
            ? "Non ci sono nuovi dati da importare. L’allenamento già in corso sul dispositivo è stato mantenuto."
            : "Non ci sono nuovi dati da importare: quelli con lo stesso ID erano già presenti.",
        );
        return;
      }

      setTransferStatus(
        `Importazione riuscita: ${plans.added} schede, ${history.added} allenamenti nello storico, ${bodyWeight.added} misure, ${recovery.added} check-in e ${creatine.added} giorni con creatina aggiunti${activeSessionAdded ? "; 1 allenamento in corso importato" : ""}${preferencesChanged ? "; preferenze aggiornate" : ""}. I dati esistenti sono stati mantenuti.${activeSessionConflict ? " L’allenamento già in corso sul dispositivo ha la precedenza su quello del file." : ""} L’app si aggiornerà.`,
      );
      window.setTimeout(() => window.location.reload(), 800);
    } catch (error) {
      console.error("Importazione FitTrack non riuscita.", error);
      setTransferStatus(error.message || "Impossibile importare il file selezionato.", true);
    }
  });
}
