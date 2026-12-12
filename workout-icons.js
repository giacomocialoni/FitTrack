export const defaultWorkoutIconId = "generic";

export const workoutIconOptions = [
  { id: "chest", label: "Petto" },
  { id: "back", label: "Schiena" },
  { id: "shoulders", label: "Spalle" },
  { id: "arms", label: "Braccia" },
  { id: "core", label: "Addome" },
  { id: "legs", label: "Gambe" },
  { id: "full-body", label: "Full body" },
  { id: "cardio", label: "Cardio" },
  { id: "generic", label: "Generica" },
];

const workoutIconIds = new Set(workoutIconOptions.map((option) => option.id));

export function isWorkoutIconId(iconId) {
  return workoutIconIds.has(iconId);
}

export function getWorkoutIconLabel(iconId) {
  return workoutIconOptions.find((option) => option.id === iconId)?.label ?? "Generica";
}

export function createWorkoutIcon(iconId, className = "") {
  const resolvedIconId = isWorkoutIconId(iconId) ? iconId : defaultWorkoutIconId;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `./assets/workout-icons.svg?v=2#icon-${resolvedIconId}`);
  svg.append(use);
  return svg;
}
