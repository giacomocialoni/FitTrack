const svgNamespace = "http://www.w3.org/2000/svg";
const completedSet = (set) =>
  typeof set.completedAt === "string" && Number.isFinite(Date.parse(set.completedAt));

function startOfWeek(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function getCompletedSets(exercise) {
  return exercise.sets.filter(completedSet);
}

function formatNumber(value, maximumFractionDigits = 1) {
  return Number(value).toLocaleString("it-IT", { maximumFractionDigits });
}

function formatShortDate(value) {
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" }).format(
    new Date(value),
  );
}

function createSvgElement(tagName, attributes = {}) {
  const element = document.createElementNS(svgNamespace, tagName);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  return element;
}

function getExerciseName(exerciseId, exerciseById, fallbackName) {
  return exerciseById.get(exerciseId)?.name ?? fallbackName;
}

function getSessionLoad(session) {
  return session.exercises.reduce(
    (total, exercise) =>
      total +
      getCompletedSets(exercise).reduce(
        (exerciseTotal, set) => exerciseTotal + set.weightKg * set.reps,
        0,
      ),
    0,
  );
}

function getSessionSetCount(session) {
  return session.exercises.reduce(
    (total, exercise) => total + getCompletedSets(exercise).length,
    0,
  );
}

function renderMuscleVolumes(sessions, exerciseById) {
  const list = document.querySelector("#muscle-volume-list");
  const empty = document.querySelector("#muscle-volume-empty");
  const weekStart = startOfWeek(new Date());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const volumeByGroup = new Map();

  for (const session of sessions) {
    const startedAt = new Date(session.startedAt);
    if (
      !Number.isFinite(startedAt.getTime()) ||
      startedAt < weekStart ||
      startedAt >= weekEnd
    ) {
      continue;
    }
    for (const exercise of session.exercises) {
      const setCount = getCompletedSets(exercise).length;
      if (setCount === 0) {
        continue;
      }
      const group = exercise.group ?? exerciseById.get(exercise.exerciseId)?.group ?? "Altro";
      volumeByGroup.set(group, (volumeByGroup.get(group) ?? 0) + setCount);
    }
  }

  const entries = [...volumeByGroup].sort(
    ([firstGroup, firstCount], [secondGroup, secondCount]) =>
      secondCount - firstCount || firstGroup.localeCompare(secondGroup, "it-IT"),
  );
  empty.hidden = entries.length > 0;
  list.replaceChildren(
    ...entries.map(([group, setCount]) => {
      const item = document.createElement("div");
      item.className = "muscle-volume-item";
      const label = document.createElement("div");
      label.className = "muscle-volume-label";
      const name = document.createElement("span");
      name.textContent = group;
      const count = document.createElement("strong");
      count.textContent = `${setCount} serie`;
      label.append(name, count);
      const track = document.createElement("div");
      track.className = "muscle-volume-track";
      track.setAttribute("role", "img");
      track.setAttribute("aria-label", `${group}: ${setCount} serie completate questa settimana`);
      const fill = document.createElement("span");
      fill.style.width = `${Math.max(4, (setCount / entries[0][1]) * 100)}%`;
      track.append(fill);
      item.append(label, track);
      return item;
    }),
  );
}

function getExerciseHistory(sessions, exerciseById) {
  const historyByExercise = new Map();
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      const sets = getCompletedSets(exercise);
      if (sets.length === 0) {
        continue;
      }
      const history = historyByExercise.get(exercise.exerciseId) ?? {
        name: getExerciseName(exercise.exerciseId, exerciseById, exercise.exerciseName),
        sessions: [],
        bestWeight: 0,
        bestReps: 0,
      };
      for (const set of sets) {
        history.bestWeight = Math.max(history.bestWeight, set.weightKg);
        history.bestReps = Math.max(history.bestReps, set.reps);
      }
      history.sessions.push({
        date: session.endedAt ?? session.startedAt,
        sets,
      });
      historyByExercise.set(exercise.exerciseId, history);
    }
  }
  for (const history of historyByExercise.values()) {
    history.sessions.sort(
      (first, second) => new Date(first.date).getTime() - new Date(second.date).getTime(),
    );
  }
  return historyByExercise;
}

function renderExerciseOptions(historyByExercise, select) {
  const previousValue = select.value;
  const options = [...historyByExercise]
    .map(([id, history]) => ({ id, name: history.name }))
    .sort((first, second) => first.name.localeCompare(second.name, "it-IT"));
  select.replaceChildren(
    ...options.map(({ id, name }) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = name;
      return option;
    }),
  );
  if (options.some((option) => option.id === previousValue)) {
    select.value = previousValue;
  }
  select.disabled = options.length === 0;
  return options.length > 0;
}

function renderExerciseChart(history, exerciseName) {
  const chart = document.querySelector("#exercise-progress-chart");
  const empty = document.querySelector("#exercise-progress-empty");
  const record = document.querySelector("#exercise-progress-record");
  const metricSelect = document.querySelector("#progress-metric-select");
  const metric = metricSelect.value;
  const points = history.sessions.map((session) => {
    const value =
      metric === "weight"
        ? Math.max(...session.sets.map((set) => set.weightKg))
        : Math.max(...session.sets.map((set) => set.reps));
    return { date: session.date, value };
  });
  const hasLoadedSets = history.sessions.some((session) =>
    session.sets.some((set) => set.weightKg > 0),
  );
  metricSelect.disabled = !hasLoadedSets;
  if (!hasLoadedSets && metricSelect.value !== "reps") {
    metricSelect.value = "reps";
    return renderExerciseChart(history, exerciseName);
  }

  if (points.length === 0) {
    chart.setAttribute("hidden", "");
    empty.hidden = false;
    record.textContent = "";
    return;
  }

  const left = 44;
  const right = 342;
  const top = 18;
  const bottom = 178;
  const maxValue = Math.max(...points.map((point) => point.value), 1);
  const step = points.length > 1 ? (right - left) / (points.length - 1) : 0;
  const y = (value) => bottom - (value / maxValue) * (bottom - top);
  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${left + step * index} ${y(point.value)}`)
    .join(" ");
  const color =
    getComputedStyle(document.documentElement).getPropertyValue("--lime").trim() || "#c6f36a";
  const elements = [
    createSvgElement("text", {
      x: 2,
      y: top + 5,
      class: "progress-chart-axis-label",
    }),
  ];
  elements[0].textContent = metric === "weight" ? "kg" : "rip.";
  elements.push(
    createSvgElement("line", {
      x1: left,
      y1: bottom,
      x2: right,
      y2: bottom,
      class: "progress-chart-axis",
    }),
    createSvgElement("line", {
      x1: left,
      y1: top,
      x2: left,
      y2: bottom,
      class: "progress-chart-axis",
    }),
    createSvgElement("path", {
      d: path,
      class: "progress-chart-line",
      stroke: color,
    }),
  );

  points.forEach((point, index) => {
    const x = left + step * index;
    const marker = createSvgElement("circle", {
      cx: x,
      cy: y(point.value),
      r: 4.5,
      class: "progress-chart-point",
      fill: color,
    });
    marker.append(
      createSvgElement("title"),
    );
    marker.lastElementChild.textContent =
      `${formatShortDate(point.date)}: ${formatNumber(point.value)} ${metric === "weight" ? "kg" : "ripetizioni"}`;
    elements.push(marker);

    if (index === 0 || index === points.length - 1 || index % 2 === 0) {
      const label = createSvgElement("text", {
        x,
        y: bottom + 21,
        class: "progress-chart-date",
        "text-anchor": index === 0 ? "start" : index === points.length - 1 ? "end" : "middle",
      });
      label.textContent = formatShortDate(point.date);
      elements.push(label);
    }
  });

  chart.setAttribute(
    "aria-label",
    `${metric === "weight" ? "Carico in chilogrammi" : "Ripetizioni"} registrati per ${exerciseName} in ${points.length} sessioni.`,
  );
  chart.replaceChildren(...elements);
  chart.removeAttribute("hidden");
  empty.hidden = true;
  const best = Math.max(...points.map((point) => point.value));
  record.textContent =
    `Miglior valore registrato: ${formatNumber(best)} ${metric === "weight" ? "kg" : "ripetizioni"} · ${points.length} ${points.length === 1 ? "sessione" : "sessioni"}`;
}

function renderPersonalRecords(historyByExercise) {
  const list = document.querySelector("#personal-record-list");
  const empty = document.querySelector("#personal-records-empty");
  const histories = [...historyByExercise.values()].sort(
    (first, second) => first.name.localeCompare(second.name, "it-IT"),
  );
  empty.hidden = histories.length > 0;
  list.replaceChildren(
    ...histories.map((history) => {
      const card = document.createElement("article");
      card.className = "personal-record-card";
      const name = document.createElement("h3");
      name.textContent = history.name;
      const latest = history.sessions.at(-1);
      const latestSets = latest.sets;
      const latestWeight = Math.max(...latestSets.map((set) => set.weightKg));
      const latestReps = Math.max(...latestSets.map((set) => set.reps));
      const details = document.createElement("p");
      details.textContent =
        `Ultimo: ${latestWeight > 0 ? `${formatNumber(latestWeight)} kg · ` : ""}${latestReps} rip. · Record carico: ${history.bestWeight > 0 ? `${formatNumber(history.bestWeight)} kg` : "corpo libero"} · Record ripetizioni: ${history.bestReps}`;
      const date = document.createElement("span");
      date.textContent = `Ultima sessione · ${formatShortDate(latest.date)}`;
      card.append(name, details, date);
      return card;
    }),
  );
}

export function initializeProgress(exercises, getSessions) {
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const exerciseSelect = document.querySelector("#progress-exercise-select");
  const metricSelect = document.querySelector("#progress-metric-select");
  let historyByExercise = new Map();

  const renderSelectedExercise = () => {
    const history = historyByExercise.get(exerciseSelect.value);
    if (!history) {
      document.querySelector("#exercise-progress-chart").setAttribute("hidden", "");
      document.querySelector("#exercise-progress-empty").hidden = false;
      document.querySelector("#exercise-progress-record").textContent = "";
      return;
    }
    renderExerciseChart(history, history.name);
  };

  exerciseSelect.addEventListener("change", renderSelectedExercise);
  metricSelect.addEventListener("change", renderSelectedExercise);

  const refresh = () => {
    const sessions = getSessions().filter((session) =>
      ["completed", "partial"].includes(session.status) &&
      Number.isFinite(Date.parse(session.startedAt)) &&
      Number.isFinite(Date.parse(session.endedAt ?? session.startedAt)),
    );
    const weekStart = startOfWeek(new Date());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const sessionsThisWeek = sessions.filter((session) => {
      const startedAt = new Date(session.startedAt);
      return startedAt >= weekStart && startedAt < weekEnd;
    });
    const completedSets = sessionsThisWeek.reduce(
      (total, session) => total + getSessionSetCount(session),
      0,
    );
    const weeklyLoad = sessionsThisWeek.reduce(
      (total, session) => total + getSessionLoad(session),
      0,
    );
    document.querySelector("#progress-week-sessions").textContent = String(
      sessionsThisWeek.filter((session) => getSessionSetCount(session) > 0).length,
    );
    document.querySelector("#progress-week-sets").textContent = String(completedSets);
    document.querySelector("#progress-week-volume").textContent =
      `${formatNumber(weeklyLoad, 0)} kg`;

    renderMuscleVolumes(sessions, exerciseById);
    historyByExercise = getExerciseHistory(sessions, exerciseById);
    const hadExercises = renderExerciseOptions(historyByExercise, exerciseSelect);
    renderPersonalRecords(historyByExercise);
    if (hadExercises) {
      renderSelectedExercise();
    } else {
      document.querySelector("#exercise-progress-chart").setAttribute("hidden", "");
      document.querySelector("#exercise-progress-empty").hidden = false;
      document.querySelector("#exercise-progress-record").textContent = "";
      metricSelect.disabled = true;
    }
  };

  refresh();
  return { refresh };
}
