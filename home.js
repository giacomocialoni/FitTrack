import { createWorkoutIcon } from "./workout-icons.js?v=4";

export const weeklyGoalStorageKey = "fittrack.weeklyGoal";
const defaultWeeklyGoal = 3;
const dayInMs = 24 * 60 * 60 * 1000;

const homeDate = document.querySelector("#home-date");
const homeGreeting = document.querySelector("#home-greeting");
const goalRing = document.querySelector("#home-goal-ring");
const goalCount = document.querySelector("#home-goal-count");
const goalTarget = document.querySelector("#home-goal-target");
const homeStats = document.querySelector("#home-stats");
const homeNext = document.querySelector("#home-next");
const goalOptions = document.querySelector("#weekly-goal-options");
const goalStatus = document.querySelector("#weekly-goal-status");

let options = {};
let weeklyGoal = defaultWeeklyGoal;
let suggestionOffset = 0;
let liveTimerElement = null;

export function readWeeklyGoal() {
  try {
    const stored = Number(window.localStorage.getItem(weeklyGoalStorageKey));
    return Number.isInteger(stored) && stored >= 1 && stored <= 7 ? stored : defaultWeeklyGoal;
  } catch {
    return defaultWeeklyGoal;
  }
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date) {
  const day = startOfDay(date);
  const offset = (day.getDay() + 6) % 7;
  day.setDate(day.getDate() - offset);
  return day;
}

function getWeekKey(date) {
  return startOfWeek(date).getTime();
}

function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const pad = (value) => String(value).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
    : `${pad(minutes)}:${pad(seconds % 60)}`;
}

function formatDaysAgo(date) {
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / dayInMs);
  if (days <= 0) {
    return "oggi";
  }
  if (days === 1) {
    return "ieri";
  }
  if (days < 7) {
    return `${days} giorni fa`;
  }
  if (days < 14) {
    return "1 settimana fa";
  }
  if (days < 60) {
    return `${Math.floor(days / 7)} settimane fa`;
  }
  return `${Math.floor(days / 30)} mesi fa`;
}

function getGreeting(hour) {
  if (hour < 5) {
    return "Buonanotte";
  }
  if (hour < 13) {
    return "Buongiorno";
  }
  if (hour < 18) {
    return "Buon pomeriggio";
  }
  return "Buonasera";
}

export function estimatePlanMinutes(plan) {
  const seconds = plan.exercises.reduce(
    (total, config) => total + config.sets * (config.reps * 4 + config.restSeconds) + 60,
    0,
  );
  return Math.max(5, Math.round(seconds / 60 / 5) * 5);
}

function getWeekStats(sessions) {
  const counts = new Map();
  for (const session of sessions) {
    const key = getWeekKey(new Date(session.startedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const currentWeek = startOfWeek(new Date());
  const thisWeek = counts.get(currentWeek.getTime()) ?? 0;
  let streak = thisWeek >= weeklyGoal ? 1 : 0;
  const cursor = new Date(currentWeek);
  for (;;) {
    cursor.setDate(cursor.getDate() - 7);
    if ((counts.get(cursor.getTime()) ?? 0) < weeklyGoal) {
      break;
    }
    streak += 1;
  }
  return { thisWeek, streak };
}

function getLastSessionByPlan(sessions) {
  const lastByPlan = new Map();
  for (const session of sessions) {
    const time = new Date(session.startedAt).getTime();
    if (time > (lastByPlan.get(session.planId) ?? -Infinity)) {
      lastByPlan.set(session.planId, time);
    }
  }
  return lastByPlan;
}

function getSuggestedPlans(plans, sessions) {
  const lastByPlan = getLastSessionByPlan(sessions);
  return plans
    .filter((plan) => plan.exercises.length > 0)
    .map((plan, index) => ({ plan, index, last: lastByPlan.get(plan.id) ?? -Infinity }))
    .sort((first, second) => first.last - second.last || first.index - second.index);
}

function createStat(iconPath, html) {
  const stat = document.createElement("span");
  stat.className = "home-stat";
  if (iconPath) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", iconPath);
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
    stat.append(svg);
  }
  const text = document.createElement("span");
  for (const part of html) {
    if (typeof part === "string") {
      text.append(part);
    } else {
      const strong = document.createElement("strong");
      strong.textContent = part.strong;
      text.append(strong);
    }
  }
  stat.append(text);
  return stat;
}

const flamePath =
  "M12 22c4 0 7-2.7 7-6.6 0-3.2-2-5.6-3.6-7.4-.4 1.8-1.4 3-2.6 3.4.3-3.3-1.2-6.4-4.3-9.4.2 3.6-1.6 5.8-3.2 8C4.2 11.6 5 13.6 5 15.4 5 19.3 8 22 12 22Z";
const calendarPath = "M4.5 7.5h15v12h-15zM8 4.5v6m8-6v6M4.5 11h15";
const clockPath = "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z";

function createNextCard({ live = false, iconId, eyebrow, title, detail, actionLabel, onAction, onSwitch }) {
  homeNext.classList.toggle("is-live", live);
  const iconWrap = document.createElement("span");
  iconWrap.className = "home-next-icon";
  iconWrap.append(createWorkoutIcon(iconId, "workout-icon"));

  const copy = document.createElement("div");
  copy.className = "home-next-copy";
  const label = document.createElement("p");
  label.className = "eyebrow";
  label.textContent = eyebrow;
  const heading = document.createElement("h3");
  heading.textContent = title;
  const meta = document.createElement("p");
  meta.textContent = detail;
  copy.append(label, heading, meta);

  const nodes = [iconWrap, copy];
  if (onSwitch) {
    const switchButton = document.createElement("button");
    switchButton.className = "home-next-switch";
    switchButton.type = "button";
    switchButton.textContent = "Cambia";
    switchButton.setAttribute("aria-label", "Suggerisci un’altra scheda");
    switchButton.addEventListener("click", onSwitch);
    nodes.push(switchButton);
  }

  const action = document.createElement("button");
  action.className = "primary-button";
  action.type = "button";
  action.textContent = actionLabel;
  action.addEventListener("click", onAction);
  nodes.push(action);
  homeNext.replaceChildren(...nodes);
  return meta;
}

function renderNext(plans, sessions) {
  liveTimerElement = null;
  const active = options.getActiveSession();
  if (active) {
    liveTimerElement = createNextCard({
      live: true,
      iconId: active.planIconId,
      eyebrow: active.status === "paused" ? "In pausa" : "In corso",
      title: active.planName,
      detail: "",
      actionLabel: "Riprendi allenamento",
      onAction: options.onResume,
    });
    updateLiveTimer();
    return;
  }

  const suggestions = getSuggestedPlans(plans, sessions);
  if (suggestions.length === 0) {
    createNextCard({
      iconId: "generic",
      eyebrow: "Per iniziare",
      title: plans.length === 0 ? "Crea la tua prima scheda" : "Aggiungi esercizi a una scheda",
      detail: "Scegli esercizi, serie, ripetizioni e recuperi",
      actionLabel: plans.length === 0 ? "Crea scheda" : "Vai alle schede",
      onAction: options.onCreatePlan,
    });
    return;
  }

  const { plan, last } = suggestions[suggestionOffset % suggestions.length];
  const totalSets = plan.exercises.reduce((total, config) => total + config.sets, 0);
  const lastText = Number.isFinite(last) ? ` · ultima ${formatDaysAgo(new Date(last))}` : " · mai fatta";
  createNextCard({
    iconId: plan.iconId,
    eyebrow: suggestionOffset % suggestions.length === 0 ? "Prossima scheda" : "Alternativa",
    title: plan.name,
    detail: `${totalSets} serie · ~${estimatePlanMinutes(plan)} min${lastText}`,
    actionLabel: "Inizia allenamento",
    onAction: () => options.onStart(plan),
    onSwitch:
      suggestions.length > 1
        ? () => {
            suggestionOffset += 1;
            render();
          }
        : null,
  });
}

function updateLiveTimer() {
  const active = options.getActiveSession();
  if (!active || !liveTimerElement?.isConnected) {
    return;
  }
  liveTimerElement.textContent =
    `${formatClock(active.elapsedSeconds)} · ${active.completedSets}/${active.plannedSets} serie`;
}

function render() {
  const now = new Date();
  const plans = options.getPlans();
  const sessions = options.getSessions();

  homeDate.textContent = new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  homeGreeting.textContent = getGreeting(now.getHours());

  const { thisWeek, streak } = getWeekStats(sessions);
  const ratio = Math.min(100, Math.round((thisWeek / weeklyGoal) * 100));
  goalRing.style.setProperty("--ring-value", String(ratio));
  goalRing.classList.toggle("is-met", thisWeek >= weeklyGoal);
  goalCount.textContent = String(thisWeek);
  goalTarget.textContent = `/${weeklyGoal}`;
  goalRing.setAttribute(
    "aria-label",
    `Obiettivo settimanale: ${thisWeek} allenamenti su ${weeklyGoal}`,
  );

  const monthCount = sessions.filter((session) => {
    const date = new Date(session.startedAt);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }).length;
  const lastSession = sessions.reduce(
    (latest, session) =>
      !latest || new Date(session.startedAt) > new Date(latest.startedAt) ? session : latest,
    null,
  );

  const stats = [
    streak > 0
      ? createStat(flamePath, [{ strong: String(streak) }, streak === 1 ? " settimana di fila" : " settimane di fila"])
      : createStat(flamePath, ["Raggiungi l’obiettivo per iniziare una serie"]),
    createStat(calendarPath, [{ strong: String(monthCount) }, " questo mese"]),
  ];
  if (lastSession) {
    stats.push(createStat(clockPath, ["Ultimo ", { strong: formatDaysAgo(new Date(lastSession.startedAt)) }]));
  }
  homeStats.replaceChildren(...stats);
  renderNext(plans, sessions);
}

function renderGoalOptions() {
  if (!goalOptions) {
    return;
  }
  goalOptions.replaceChildren(
    ...Array.from({ length: 7 }, (_, index) => {
      const value = index + 1;
      const label = document.createElement("label");
      label.className = "goal-option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "weekly-goal";
      input.value = String(value);
      input.checked = value === weeklyGoal;
      input.setAttribute("aria-label", `${value} ${value === 1 ? "allenamento" : "allenamenti"} a settimana`);
      input.addEventListener("change", () => {
        try {
          window.localStorage.setItem(weeklyGoalStorageKey, String(value));
          goalStatus.textContent = `Obiettivo: ${value} ${value === 1 ? "allenamento" : "allenamenti"} a settimana.`;
          goalStatus.dataset.state = "success";
        } catch (error) {
          console.error("Salvataggio dell’obiettivo non riuscito.", error);
          goalStatus.textContent = "Non è stato possibile salvare l’obiettivo.";
          goalStatus.dataset.state = "error";
        }
        weeklyGoal = value;
        render();
      });
      const text = document.createElement("span");
      text.textContent = String(value);
      label.append(input, text);
      return label;
    }),
  );
}

export function initializeHome(homeOptions) {
  options = homeOptions;
  weeklyGoal = readWeeklyGoal();
  renderGoalOptions();
  render();
  window.setInterval(updateLiveTimer, 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      render();
    }
  });
  return {
    refresh: () => {
      weeklyGoal = readWeeklyGoal();
      render();
    },
  };
}
