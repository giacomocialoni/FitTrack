import {
  createWorkoutIcon,
  defaultWorkoutIconId,
  getWorkoutIconLabel,
  isWorkoutIconId,
} from "./workout-icons.js?v=1";
import { getSessionCompletionPercent } from "./workout-session.js?v=12";

const bodyWeightStorageKey = "fittrack.bodyWeightEntries";
const creatineStorageKey = "fittrack.creatineLog";
const calendarMonthLabel = document.querySelector("#calendar-month-label");
const calendarGrid = document.querySelector("#calendar-grid");
const calendarWeekdays = document.querySelector("#calendar-weekdays");
const calendarLegend = document.querySelector("#calendar-legend");
const calendarSelectedDate = document.querySelector("#calendar-selected-date");
const calendarDaySessions = document.querySelector("#calendar-day-sessions");
const creatineCheckin = document.querySelector("#creatine-checkin");
const creatineToggle = document.querySelector("#creatine-toggle");
const creatineDateLabel = document.querySelector("#creatine-date-label");
const creatineState = document.querySelector("#creatine-state");
const creatineMessage = document.querySelector("#creatine-message");
const previousMonthButton = document.querySelector("#calendar-previous-month");
const nextMonthButton = document.querySelector("#calendar-next-month");
const planPrompt = document.querySelector("#dashboard-plan-prompt");
const bodyWeightSummary = document.querySelector("#bodyweight-summary");
const bodyWeightHistory = document.querySelector("#bodyweight-history");
const bodyWeightDialog = document.querySelector("#bodyweight-dialog");
const bodyWeightForm = document.querySelector("#bodyweight-form");
const bodyWeightInput = document.querySelector("#bodyweight-value");
const bodyWeightFormStatus = document.querySelector("#bodyweight-form-status");
const bodyWeightAddButton = document.querySelector("#bodyweight-add");
const bodyWeightChart = document.querySelector("#bodyweight-chart");
const bodyWeightChartEmpty = document.querySelector("#bodyweight-chart-empty");
const bodyWeightRangeButtons = document.querySelectorAll(".bodyweight-range-button");
const svgNamespace = "http://www.w3.org/2000/svg";

let getPlans = () => [];
let getSessions = () => [];
let getRestDays = () => [];
let plans = [];
let sessions = [];
let bodyWeightEntries = [];
let bodyWeightReadFailed = false;
let creatineDates = new Set();
let creatineReadFailed = false;
let selectedBodyWeightRange = 7;
let displayedMonth = firstDayOfMonth(new Date());
let selectedDate = new Date();

function firstDayOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function padDatePart(value) {
  return String(value).padStart(2, "0");
}

function getDateKey(date) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

function isValidDateKey(value) {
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

function getCreatineDates() {
  const stored = window.localStorage.getItem(creatineStorageKey);
  if (stored === null) {
    return new Set();
  }
  const parsed = JSON.parse(stored);
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.dates) ||
    !parsed.dates.every((date) => typeof date === "string" && isValidDateKey(date)) ||
    new Set(parsed.dates).size !== parsed.dates.length
  ) {
    throw new Error("Il registro della creatina salvato non ha un formato valido.");
  }
  return new Set(parsed.dates);
}

function getDateLabel(date, options = { weekday: "long", day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat("it-IT", options).format(date);
}

function getSessionsByDate() {
  const grouped = new Map();
  for (const session of sessions) {
    const date = new Date(session.startedAt);
    if (!Number.isFinite(date.getTime())) {
      continue;
    }
    const key = getDateKey(date);
    const daySessions = grouped.get(key) ?? [];
    daySessions.push(session);
    grouped.set(key, daySessions);
  }
  for (const daySessions of grouped.values()) {
    daySessions.sort(
      (first, second) => new Date(first.startedAt).getTime() - new Date(second.startedAt).getTime(),
    );
  }
  return grouped;
}

function getSessionIconId(session) {
  return isWorkoutIconId(session.planIconId) ? session.planIconId : defaultWorkoutIconId;
}

function getMonthHeading(date) {
  return getDateLabel(date, { month: "long", year: "numeric" });
}

function renderCalendarLegend() {
  const iconIds = new Set();
  for (const plan of plans) {
    iconIds.add(isWorkoutIconId(plan.iconId) ? plan.iconId : defaultWorkoutIconId);
  }
  for (const session of sessions) {
    iconIds.add(getSessionIconId(session));
  }

  const items = [...iconIds].map((iconId) => {
    const item = document.createElement("span");
    item.className = "calendar-legend-item";
    item.setAttribute("role", "listitem");
    item.append(createWorkoutIcon(iconId, "calendar-legend-icon"));
    const label = document.createElement("span");
    label.textContent = getWorkoutIconLabel(iconId);
    item.append(label);
    return item;
  });
  const creatineItem = document.createElement("span");
  creatineItem.className = "calendar-legend-item";
  creatineItem.setAttribute("role", "listitem");
  const creatineIcon = document.createElement("span");
  creatineIcon.className = "calendar-legend-creatine";
  creatineIcon.setAttribute("aria-hidden", "true");
  creatineIcon.textContent = "✓";
  const creatineLabel = document.createElement("span");
  creatineLabel.textContent = "Creatina";
  creatineItem.append(creatineIcon, creatineLabel);
  items.push(creatineItem);
  calendarLegend.replaceChildren(
    ...items,
  );
}

function createSessionMarker(session) {
  const marker = document.createElement("span");
  marker.className = "calendar-session-marker";
  marker.append(createWorkoutIcon(getSessionIconId(session), "calendar-session-icon"));
  const percent = document.createElement("span");
  percent.textContent = `${getSessionCompletionPercent(session)}%`;
  marker.append(percent);
  return marker;
}

function renderCalendar() {
  const groupedSessions = getSessionsByDate();
  const restDays = new Set(getRestDays());
  const year = displayedMonth.getFullYear();
  const month = displayedMonth.getMonth();
  const numberOfDays = new Date(year, month + 1, 0).getDate();
  const leadingDays = (new Date(year, month, 1).getDay() + 6) % 7;
  const cellCount = Math.ceil((leadingDays + numberOfDays) / 7) * 7;
  const todayKey = getDateKey(new Date());
  const selectedKey = getDateKey(selectedDate);

  calendarMonthLabel.textContent = getMonthHeading(displayedMonth);
  calendarMonthLabel.style.textTransform = "capitalize";
  nextMonthButton.disabled =
    year > new Date().getFullYear() ||
    (year === new Date().getFullYear() && month >= new Date().getMonth());

  calendarGrid.replaceChildren(
    ...Array.from({ length: cellCount }, (_, index) => {
      const dayNumber = index - leadingDays + 1;
      if (dayNumber < 1 || dayNumber > numberOfDays) {
        const emptyCell = document.createElement("span");
        emptyCell.className = "calendar-day is-empty";
        emptyCell.setAttribute("aria-hidden", "true");
        return emptyCell;
      }

      const date = new Date(year, month, dayNumber);
      const dateKey = getDateKey(date);
      const daySessions = groupedSessions.get(dateKey) ?? [];
      const hasCreatine = creatineDates.has(dateKey);
      const isRestDay = restDays.has(date.getDay());
      const dayButton = document.createElement("button");
      dayButton.className = "calendar-day";
      dayButton.type = "button";
      dayButton.setAttribute("aria-pressed", String(dateKey === selectedKey));
      dayButton.classList.toggle("is-today", dateKey === todayKey);
      if (dateKey === todayKey) {
        dayButton.setAttribute("aria-current", "date");
      }
      dayButton.classList.toggle("has-session", daySessions.length > 0);
      dayButton.classList.toggle("is-rest-day", isRestDay);
      dayButton.classList.toggle("has-creatine", hasCreatine);

      const dayNumberLabel = document.createElement("span");
      dayNumberLabel.className = "calendar-day-number";
      dayNumberLabel.textContent = String(dayNumber);
      dayButton.append(dayNumberLabel);

      if (hasCreatine) {
        const creatineMarker = document.createElement("span");
        creatineMarker.className = "calendar-creatine-marker";
        creatineMarker.setAttribute("aria-hidden", "true");
        creatineMarker.textContent = "✓";
        dayButton.append(creatineMarker);
      }

      if (daySessions.length > 0) {
        const markers = document.createElement("span");
        markers.className = "calendar-day-markers";
        markers.setAttribute("aria-hidden", "true");
        for (const session of daySessions.slice(0, 2)) {
          markers.append(createSessionMarker(session));
        }
        if (daySessions.length > 2) {
          const overflow = document.createElement("span");
          overflow.className = "calendar-session-overflow";
          overflow.textContent = `+${daySessions.length - 2}`;
          markers.append(overflow);
        }
        dayButton.append(markers);
      }

      const sessionDescription =
        daySessions.length === 0
          ? "nessuna sessione"
          : daySessions
              .map(
                (session) =>
                  `${session.planName}, ${getSessionCompletionPercent(session)}%`,
              )
              .join("; ");
      dayButton.setAttribute(
        "aria-label",
        `${getDateLabel(date)}: ${sessionDescription}${isRestDay ? "; giorno di riposo programmato" : ""}${hasCreatine ? "; creatina segnata" : ""}`,
      );
      dayButton.addEventListener("click", () => {
        selectedDate = date;
        renderCalendar();
        renderSelectedDay();
      });
      return dayButton;
    }),
  );

  renderCalendarLegend();
}

function formatDuration(seconds) {
  const totalMinutes = Math.floor(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} h ${minutes} min` : `${totalMinutes} min`;
}

function renderCreatineControl() {
  const selectedKey = getDateKey(selectedDate);
  const todayKey = getDateKey(new Date());
  const isFutureDate = selectedKey > todayKey;
  const isTaken = creatineDates.has(selectedKey);
  creatineToggle.checked = isTaken;
  creatineToggle.disabled = creatineReadFailed || isFutureDate;
  creatineDateLabel.textContent =
    selectedKey === todayKey ? "Oggi" : getDateLabel(selectedDate);
  creatineState.textContent = isTaken ? "Presa" : "Da segnare";
  creatineCheckin.classList.toggle("is-taken", isTaken);
  creatineMessage.dataset.state = creatineReadFailed ? "error" : "info";
  creatineMessage.textContent = creatineReadFailed
    ? "Il registro esistente non è leggibile e non verrà sovrascritto."
    : isFutureDate
      ? "Puoi registrare l’assunzione solo per oggi o per i giorni passati."
      : isTaken
        ? "Assunzione registrata per questo giorno."
        : "";
}

function saveCreatineForSelectedDate() {
  const dateKey = getDateKey(selectedDate);
  if (dateKey > getDateKey(new Date()) || creatineReadFailed) {
    renderCreatineControl();
    return;
  }
  const nextDates = new Set(creatineDates);
  if (creatineToggle.checked) {
    nextDates.add(dateKey);
  } else {
    nextDates.delete(dateKey);
  }
  try {
    window.localStorage.setItem(
      creatineStorageKey,
      JSON.stringify({ version: 1, dates: [...nextDates].sort() }),
    );
  } catch (error) {
    console.error("Salvataggio dell’assunzione di creatina non riuscito.", error);
    renderCreatineControl();
    creatineMessage.dataset.state = "error";
    creatineMessage.textContent =
      "Salvataggio non riuscito; il registro precedente è rimasto intatto.";
    return;
  }
  creatineDates = nextDates;
  renderCalendar();
  renderCreatineControl();
}

function renderSelectedDay() {
  const selectedSessions = getSessionsByDate().get(getDateKey(selectedDate)) ?? [];
  calendarSelectedDate.textContent = getDateLabel(selectedDate);
  renderCreatineControl();
  if (selectedSessions.length === 0) {
    const empty = document.createElement("p");
    empty.className = "calendar-day-empty";
    empty.textContent = "Nessun allenamento registrato in questo giorno.";
    calendarDaySessions.replaceChildren(empty);
    return;
  }

  calendarDaySessions.replaceChildren(
    ...selectedSessions.map((session) => {
      const card = document.createElement("article");
      card.className = "calendar-session-card";
      const icon = createWorkoutIcon(getSessionIconId(session), "calendar-session-card-icon");
      const details = document.createElement("div");
      details.className = "calendar-session-card-details";
      const title = document.createElement("h3");
      title.textContent = session.planName;
      const time = document.createElement("p");
      time.textContent = new Intl.DateTimeFormat("it-IT", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(session.startedAt));
      details.append(title, time);

      const status = document.createElement("span");
      status.className = `calendar-session-status${session.status === "completed" ? " is-complete" : ""}`;
      status.textContent = session.status === "completed" ? "Completata" : "Parziale";
      const percent = document.createElement("strong");
      percent.className = "calendar-session-percent";
      percent.textContent = `${getSessionCompletionPercent(session)}%`;
      const result = document.createElement("div");
      result.className = "calendar-session-result";
      result.append(status, percent);

      card.append(icon, details, result);
      return card;
    }),
  );
}

function getBodyWeightEntries() {
  const stored = window.localStorage.getItem(bodyWeightStorageKey);
  if (stored === null) {
    return [];
  }

  const parsed = JSON.parse(stored);
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.entries) ||
    !parsed.entries.every(
      (entry) =>
        entry !== null &&
        typeof entry === "object" &&
        typeof entry.id === "string" &&
        typeof entry.measuredAt === "string" &&
        Number.isFinite(Date.parse(entry.measuredAt)) &&
        Number.isFinite(entry.weightKg) &&
        entry.weightKg > 0 &&
        entry.weightKg <= 500,
    )
  ) {
    throw new Error("I dati del peso corporeo salvati non hanno un formato valido.");
  }
  return parsed.entries;
}

function formatWeight(weightKg) {
  return `${weightKg.toLocaleString("it-IT", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} kg`;
}

function createChartElement(name, attributes = {}) {
  const element = document.createElementNS(svgNamespace, name);
  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, String(value));
  }
  return element;
}

function renderBodyWeightChart() {
  const rangeLabel =
    selectedBodyWeightRange === 365 ? "ultimi 12 mesi" : `ultimi ${selectedBodyWeightRange} giorni`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const firstDay = new Date(today);
  firstDay.setDate(firstDay.getDate() - selectedBodyWeightRange + 1);
  const entriesByDay = new Map();

  for (const entry of bodyWeightEntries) {
    const measuredAt = new Date(entry.measuredAt);
    const day = new Date(measuredAt.getFullYear(), measuredAt.getMonth(), measuredAt.getDate());
    if (day < firstDay || day > today) {
      continue;
    }
    const key = getDateKey(day);
    const previous = entriesByDay.get(key);
    if (!previous || new Date(entry.measuredAt) > new Date(previous.measuredAt)) {
      entriesByDay.set(key, entry);
    }
  }

  const days = Array.from({ length: selectedBodyWeightRange }, (_, index) => {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + index);
    return { date, entry: entriesByDay.get(getDateKey(date)) ?? null };
  });
  const measuredDays = days
    .map((day, index) => (day.entry ? { ...day, index } : null))
    .filter((day) => day !== null);
  bodyWeightChart.replaceChildren();

  if (measuredDays.length === 0) {
    bodyWeightChart.setAttribute("hidden", "");
    bodyWeightChartEmpty.hidden = false;
    bodyWeightChartEmpty.textContent =
      bodyWeightEntries.length === 0
        ? "Registra una misura per vedere il grafico."
        : "Nessuna misura nell’intervallo selezionato.";
    return;
  }

  bodyWeightChart.removeAttribute("hidden");
  bodyWeightChartEmpty.hidden = true;
  const weights = measuredDays.map(({ entry }) => entry.weightKg);
  const recordedMinimum = Math.min(...weights);
  const recordedMaximum = Math.max(...weights);
  const recordedRange = recordedMaximum - recordedMinimum;
  const padding = Math.max(0.5, recordedRange * 0.1);
  const minimum = recordedMinimum - padding;
  const maximum = recordedMaximum + padding;
  const plot = { left: 50, right: 350, top: 18, bottom: 176 };
  const yForWeight = (weight) =>
    plot.bottom - ((weight - minimum) / (maximum - minimum)) * (plot.bottom - plot.top);
  const xForIndex = (index) =>
    plot.left + (index / Math.max(1, days.length - 1)) * (plot.right - plot.left);
  const axisTitle = createChartElement("text", {
    class: "bodyweight-chart-axis-title",
    x: 11,
    y: (plot.top + plot.bottom) / 2,
    transform: `rotate(-90 11 ${(plot.top + plot.bottom) / 2})`,
    "text-anchor": "middle",
  });
  axisTitle.textContent = "Peso (kg)";
  const chartElements = [axisTitle];

  for (let tick = 0; tick <= 4; tick += 1) {
    const y = plot.bottom - (tick / 4) * (plot.bottom - plot.top);
    const value = minimum + (tick / 4) * (maximum - minimum);
    const gridLine = createChartElement("line", {
      class: "bodyweight-chart-grid",
      x1: plot.left,
      x2: plot.right,
      y1: y,
      y2: y,
    });
    const label = createChartElement("text", {
      class: "bodyweight-chart-label",
      x: plot.left - 7,
      y: y + 3,
      "text-anchor": "end",
    });
    label.textContent = value.toLocaleString("it-IT", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    chartElements.push(gridLine, label);
  }

  const path = measuredDays
    .map(({ index, entry }, pointIndex) => {
      const command = pointIndex === 0 ? "M" : "L";
      return `${command}${xForIndex(index).toFixed(2)},${yForWeight(entry.weightKg).toFixed(2)}`;
    })
    .join(" ");
  chartElements.push(
    createChartElement("path", {
      class: "bodyweight-chart-line",
      d: path,
    }),
  );

  for (const { date, entry, index } of measuredDays) {
    const dot = createChartElement("circle", {
      class: "bodyweight-chart-point",
      cx: xForIndex(index),
      cy: yForWeight(entry.weightKg),
      r: 4,
    });
    const tooltip = createChartElement("title");
    tooltip.textContent = `${getDateLabel(date, { day: "numeric", month: "long" })}: ${formatWeight(entry.weightKg)}`;
    dot.append(tooltip);
    chartElements.push(dot);
  }

  const tickIndices =
    selectedBodyWeightRange === 7
      ? [0, 1, 2, 3, 4, 5, 6]
      : selectedBodyWeightRange === 30
        ? [0, 6, 12, 18, 24, 29]
        : Array.from({ length: 12 }, (_, index) =>
            Math.round((index * (selectedBodyWeightRange - 1)) / 11),
          );
  for (const index of tickIndices) {
    const date = days[index].date;
    const label = createChartElement("text", {
      class: "bodyweight-chart-label bodyweight-chart-date",
      x: xForIndex(index),
      y: 193,
      "text-anchor": "middle",
    });
    label.textContent =
      selectedBodyWeightRange === 365
        ? new Intl.DateTimeFormat("it-IT", { month: "short" }).format(date).replace(/\.$/, "")
        : new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "numeric" }).format(date);
    chartElements.push(label);
  }

  const xAxisTitle = createChartElement("text", {
    class: "bodyweight-chart-axis-title",
    x: (plot.left + plot.right) / 2,
    y: 217,
    "text-anchor": "middle",
  });
  xAxisTitle.textContent = "Giorni";
  chartElements.push(xAxisTitle);
  bodyWeightChart.setAttribute(
    "aria-label",
    `Grafico del peso negli ${rangeLabel}, da ${minimum.toLocaleString("it-IT", { maximumFractionDigits: 1 })} a ${maximum.toLocaleString("it-IT", { maximumFractionDigits: 1 })} kg. ${measuredDays.length} giorni con una misura; i giorni senza misure non hanno un punto.`,
  );
  bodyWeightChart.replaceChildren(...chartElements);
}

function renderBodyWeight() {
  if (bodyWeightReadFailed) {
    bodyWeightSummary.textContent =
      "Le misure salvate non sono leggibili. Non verranno sovrascritte con dati vuoti.";
    bodyWeightSummary.dataset.state = "error";
    bodyWeightHistory.replaceChildren();
    bodyWeightChart.setAttribute("hidden", "");
    bodyWeightChartEmpty.hidden = true;
    bodyWeightAddButton.disabled = true;
    return;
  }

  bodyWeightAddButton.disabled = false;
  bodyWeightSummary.dataset.state = "info";
  const recentEntries = [...bodyWeightEntries]
    .sort((first, second) => new Date(second.measuredAt) - new Date(first.measuredAt))
    .slice(0, 5);

  if (recentEntries.length === 0) {
    bodyWeightSummary.textContent = "Registra una misura per iniziare a seguire il tuo andamento.";
    bodyWeightHistory.replaceChildren();
    renderBodyWeightChart();
    return;
  }

  const latest = recentEntries[0];
  const summary = document.createElement("div");
  summary.className = "bodyweight-latest";
  const currentValue = document.createElement("strong");
  currentValue.textContent = formatWeight(latest.weightKg);
  const measuredDate = document.createElement("span");
  measuredDate.textContent = `Ultima misura · ${getDateLabel(new Date(latest.measuredAt), {
    day: "numeric",
    month: "short",
  })}`;
  summary.append(currentValue, measuredDate);

  if (recentEntries.length > 1) {
    const difference = latest.weightKg - recentEntries[1].weightKg;
    const change = document.createElement("span");
    change.className = "bodyweight-change";
    change.textContent =
      difference === 0
        ? "Stabile rispetto alla misura precedente"
        : `${difference > 0 ? "+" : "−"}${Math.abs(difference).toLocaleString("it-IT", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })} kg rispetto alla misura precedente`;
    summary.append(change);
  }
  bodyWeightSummary.replaceChildren(summary);
  renderBodyWeightChart();

  bodyWeightHistory.replaceChildren(
    ...recentEntries.map((entry) => {
      const item = document.createElement("li");
      const date = document.createElement("span");
      date.textContent = getDateLabel(new Date(entry.measuredAt), {
        day: "numeric",
        month: "short",
      });
      const value = document.createElement("strong");
      value.textContent = formatWeight(entry.weightKg);
      item.append(date, value);
      return item;
    }),
  );
}

function saveBodyWeight(event) {
  event.preventDefault();
  const weightKg = Number(bodyWeightInput.value);
  if (!Number.isFinite(weightKg) || weightKg < 1 || weightKg > 500) {
    bodyWeightFormStatus.textContent = "Inserisci un peso tra 1 e 500 kg.";
    bodyWeightFormStatus.dataset.state = "error";
    bodyWeightInput.focus();
    return;
  }

  const entry = {
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    measuredAt: new Date().toISOString(),
    weightKg: Math.round(weightKg * 10) / 10,
  };
  const nextEntries = [...bodyWeightEntries, entry];
  try {
    window.localStorage.setItem(
      bodyWeightStorageKey,
      JSON.stringify({ version: 1, entries: nextEntries }),
    );
  } catch (error) {
    console.error("Salvataggio del peso corporeo non riuscito.", error);
    bodyWeightFormStatus.textContent =
      "Salvataggio non riuscito. La misura non è stata aggiunta; controlla lo spazio disponibile sul dispositivo.";
    bodyWeightFormStatus.dataset.state = "error";
    return;
  }

  bodyWeightEntries = nextEntries;
  bodyWeightFormStatus.textContent = "";
  bodyWeightDialog.close();
  bodyWeightForm.reset();
  renderBodyWeight();
}

function changeMonth(offset) {
  displayedMonth = new Date(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth() + offset,
    1,
  );
  selectedDate = new Date(displayedMonth);
  renderCalendar();
  renderSelectedDay();
}

export function initializeDashboard(options) {
  getPlans = options.getPlans;
  getSessions = options.getSessions;
  getRestDays = options.getRestDays ?? (() => []);
  plans = getPlans();
  sessions = getSessions();
  try {
    bodyWeightEntries = getBodyWeightEntries();
  } catch (error) {
    console.error("Caricamento del peso corporeo non riuscito.", error);
    bodyWeightReadFailed = true;
  }
  try {
    creatineDates = getCreatineDates();
  } catch (error) {
    console.error("Caricamento del registro della creatina non riuscito.", error);
    creatineReadFailed = true;
  }

  const monday = new Date(2024, 0, 1);
  calendarWeekdays.replaceChildren(
    ...Array.from({ length: 7 }, (_, index) => {
      const label = document.createElement("span");
      label.textContent = getDateLabel(new Date(2024, 0, monday.getDate() + index), {
        weekday: "short",
      }).replace(/\.$/, "");
      return label;
    }),
  );
  previousMonthButton.addEventListener("click", () => changeMonth(-1));
  nextMonthButton.addEventListener("click", () => changeMonth(1));
  creatineToggle.addEventListener("change", saveCreatineForSelectedDate);
  bodyWeightAddButton.addEventListener("click", () => {
    bodyWeightFormStatus.textContent = "";
    bodyWeightDialog.showModal();
    bodyWeightInput.focus();
  });
  for (const button of bodyWeightRangeButtons) {
    button.addEventListener("click", () => {
      selectedBodyWeightRange = Number(button.dataset.days);
      for (const rangeButton of bodyWeightRangeButtons) {
        rangeButton.setAttribute(
          "aria-pressed",
          String(rangeButton === button),
        );
      }
      renderBodyWeightChart();
    });
  }
  document.querySelector("#bodyweight-close").addEventListener("click", () => bodyWeightDialog.close());
  document.querySelector("#bodyweight-cancel").addEventListener("click", () => bodyWeightDialog.close());
  bodyWeightDialog.addEventListener("click", (event) => {
    if (event.target === bodyWeightDialog) {
      bodyWeightDialog.close();
    }
  });
  bodyWeightForm.addEventListener("submit", saveBodyWeight);

  const refresh = () => {
    plans = getPlans();
    sessions = getSessions();
    planPrompt.hidden = plans.length > 0;
    renderCalendar();
    renderSelectedDay();
    renderBodyWeight();
  };
  refresh();

  return { refresh };
}
