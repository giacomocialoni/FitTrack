/**
 * Modifiche alle schede (specifica §6.4): funzioni pure per l'editor e per l'elenco.
 * Restituiscono sempre schede ed elenchi nuovi; se non cambia nulla, quelli ricevuti.
 */
import { getExercise } from "./catalog";
import { createId } from "./ids";
import { clamp, clampDecimal, clampInteger } from "./numbers";
import { proposedPlanExercise } from "./plans";
import { applySuggestion, type ProgressionSuggestion } from "./progression";
import { defaultPlanCategory, limits, type Plan, type PlanExercise, type Session } from "./types";

/** Scheda vuota, da completare nell'editor. */
export function createEmptyPlan(id: string = createId()): Plan {
  return { id, name: "", description: "", category: defaultPlanCategory, exercises: [] };
}

// --- Esercizi della scheda ----------------------------------------------------

/**
 * Aggiunge esercizi in fondo, nell'ordine dato, con i valori proposti (§7.11).
 * Quelli già nella scheda e quelli che il catalogo non conosce si saltano.
 */
export function addPlanExercises(
  plan: Plan,
  exerciseIds: readonly string[],
  sessions: readonly Session[],
  newId: () => string = createId,
): Plan {
  const present = new Set(plan.exercises.map((entry) => entry.exerciseId));
  const added: PlanExercise[] = [];
  for (const exerciseId of exerciseIds) {
    if (present.has(exerciseId) || !getExercise(exerciseId)) {
      continue;
    }
    present.add(exerciseId);
    added.push(proposedPlanExercise(exerciseId, sessions, newId()));
  }
  return added.length > 0 ? { ...plan, exercises: [...plan.exercises, ...added] } : plan;
}

/** I valori di un esercizio della scheda che l'editor può cambiare. */
export interface PlanExerciseChanges {
  sets?: number;
  reps?: number;
  weightKg?: number;
  durationSeconds?: number;
  restSeconds?: number;
}

/** Il nuovo valore riportato nei limiti; se manca o non è un numero, resta quello attuale. */
function fit(next: number | undefined, current: number, limit: (value: number) => number): number {
  return next === undefined || !Number.isFinite(next) ? current : limit(next);
}

function withChanges(entry: PlanExercise, changes: PlanExerciseChanges): PlanExercise {
  const sets = fit(changes.sets, entry.sets, (value) => clampInteger(value, limits.sets.min, limits.sets.max));
  const restSeconds = fit(changes.restSeconds, entry.restSeconds, (value) =>
    clampInteger(value, limits.restSeconds.min, limits.restSeconds.max),
  );
  const weight = (current: number) =>
    fit(changes.weightKg, current, (value) => clampDecimal(value, limits.weightKg.min, limits.weightKg.max));

  switch (entry.measure) {
    case "reps":
      return {
        ...entry,
        sets,
        reps: fit(changes.reps, entry.reps, (value) => clampInteger(value, limits.reps.min, limits.reps.max)),
        weightKg: weight(entry.weightKg),
        restSeconds,
      };
    case "time": {
      const range = limits.planDuration.time;
      return {
        ...entry,
        sets,
        durationSeconds: fit(changes.durationSeconds, entry.durationSeconds, (value) =>
          clampInteger(value, range.min, range.max),
        ),
        weightKg: weight(entry.weightKg),
        restSeconds,
      };
    }
    case "cardio": {
      const range = limits.planDuration.cardio;
      return {
        ...entry,
        sets,
        durationSeconds: fit(changes.durationSeconds, entry.durationSeconds, (value) =>
          clampInteger(value, range.min, range.max),
        ),
        restSeconds,
      };
    }
  }
}

function sameValues(first: PlanExercise, second: PlanExercise): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

/** Cambia i valori di un esercizio entro i limiti di §5.2; i campi che il suo tipo di misura non ha si ignorano. */
export function updatePlanExercise(plan: Plan, entryId: string, changes: PlanExerciseChanges): Plan {
  const index = plan.exercises.findIndex((entry) => entry.id === entryId);
  const entry = plan.exercises[index];
  if (!entry) {
    return plan;
  }
  const next = withChanges(entry, changes);
  if (sameValues(next, entry)) {
    return plan;
  }
  return { ...plan, exercises: plan.exercises.map((item, position) => (position === index ? next : item)) };
}

export function removePlanExercise(plan: Plan, entryId: string): Plan {
  const exercises = plan.exercises.filter((entry) => entry.id !== entryId);
  return exercises.length === plan.exercises.length ? plan : { ...plan, exercises };
}

/** Sposta un esercizio nella posizione indicata (da 0), riportata nei limiti dell'elenco. */
export function movePlanExercise(plan: Plan, entryId: string, toIndex: number): Plan {
  const from = plan.exercises.findIndex((entry) => entry.id === entryId);
  if (from < 0 || !Number.isFinite(toIndex)) {
    return plan;
  }
  const to = clamp(Math.round(toIndex), 0, plan.exercises.length - 1);
  if (to === from) {
    return plan;
  }
  const exercises = plan.exercises.filter((entry) => entry.id !== entryId);
  exercises.splice(to, 0, plan.exercises[from] as PlanExercise);
  return { ...plan, exercises };
}

// --- Controlli ----------------------------------------------------------------

/** Errori da mostrare accanto al campo: quale campo e cosa fare. */
export interface PlanIssues {
  name?: string;
  description?: string;
  exercises?: string;
}

/** I controlli di §5.2 che l'editor non può già impedire da solo. */
export function planIssues(plan: Plan): PlanIssues {
  const issues: PlanIssues = {};
  const name = plan.name.trim();
  if (name.length === 0) {
    issues.name = "Scrivi un nome per la scheda.";
  } else if (name.length > limits.planName) {
    issues.name = `Il nome può avere al massimo ${limits.planName} caratteri.`;
  }
  if (plan.description.trim().length > limits.planDescription) {
    issues.description = `La descrizione può avere al massimo ${limits.planDescription} caratteri.`;
  }
  if (plan.exercises.length === 0) {
    issues.exercises = "Aggiungi almeno un esercizio.";
  }
  return issues;
}

export function hasIssues(issues: PlanIssues): boolean {
  return Object.values(issues).some((message) => message !== undefined);
}

/** La scheda come si salva: nome e descrizione senza spazi in più ai lati. */
export function normalizePlan(plan: Plan): Plan {
  const name = plan.name.trim();
  const description = plan.description.trim();
  return name === plan.name && description === plan.description ? plan : { ...plan, name, description };
}

// --- Elenco delle schede --------------------------------------------------------

/** Sostituisce la scheda con lo stesso id, oppure la aggiunge in fondo. */
export function upsertPlan(plans: readonly Plan[], plan: Plan): Plan[] {
  const index = plans.findIndex((item) => item.id === plan.id);
  return index < 0 ? [...plans, plan] : plans.map((item, position) => (position === index ? plan : item));
}

/** Inserisce una scheda subito dopo quella indicata, oppure in fondo se non c'è. */
export function insertPlanAfter(plans: readonly Plan[], plan: Plan, afterId: string): Plan[] {
  const index = plans.findIndex((item) => item.id === afterId);
  return insertPlanAt(plans, plan, index < 0 ? plans.length : index + 1);
}

/** Inserisce una scheda nella posizione indicata, per esempio per annullare un'eliminazione. */
export function insertPlanAt(plans: readonly Plan[], plan: Plan, index: number): Plan[] {
  const next = plans.filter((item) => item.id !== plan.id);
  next.splice(clamp(Math.round(index), 0, next.length), 0, plan);
  return next;
}

export function removePlan(plans: readonly Plan[], planId: string): Plan[] {
  return plans.filter((item) => item.id !== planId);
}

// --- Progressione ---------------------------------------------------------------

/** Applica i suggerimenti di progressione scelti (§7.5): solo su conferma esplicita. */
export function applyPlanSuggestions(
  plan: Plan,
  suggestions: readonly { entryId: string; suggestion: ProgressionSuggestion }[],
): Plan {
  const byEntry = new Map(suggestions.map((item) => [item.entryId, item.suggestion]));
  let changed = false;
  const exercises = plan.exercises.map((entry) => {
    const suggestion = byEntry.get(entry.id);
    const next = suggestion ? applySuggestion(entry, suggestion) : entry;
    changed ||= next !== entry;
    return next;
  });
  return changed ? { ...plan, exercises } : plan;
}
