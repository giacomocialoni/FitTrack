import { describe, expect, it } from "vitest";
import {
  cardioEntry,
  concludedSession,
  makePlan,
  repsEntry,
  sequentialIds,
  timeEntry,
} from "../../../tests/builders";
import { getExercise, startingWeightKg } from "./catalog";
import {
  addPlanExercises,
  applyPlanSuggestions,
  createEmptyPlan,
  hasIssues,
  insertPlanAfter,
  insertPlanAt,
  movePlanExercise,
  normalizePlan,
  planIssues,
  removePlan,
  removePlanExercise,
  updatePlanExercise,
  upsertPlan,
} from "./plan-editor";
import { planProgressionSuggestions } from "./progression";
import type { Plan } from "./types";
import { parsePlan } from "./validation";

const bench = "distensioni-manubri-panca-piana";
const curl = "curl-manubri";
const squat = "squat-corpo-libero";

describe("scheda nuova", () => {
  it("parte vuota e Generica: mancano solo il nome e gli esercizi", () => {
    const plan = createEmptyPlan("nuova");
    expect(plan).toEqual({ id: "nuova", name: "", description: "", category: "generic", exercises: [] });
    expect(planIssues(plan)).toEqual({
      name: "Scrivi un nome per la scheda.",
      exercises: "Aggiungi almeno un esercizio.",
    });
  });
});

describe("aggiunta di esercizi", () => {
  it("usa i valori proposti per ogni tipo di misura, nell'ordine scelto", () => {
    const plan = addPlanExercises(createEmptyPlan("p"), [bench, "plank", "camminata-tapis-roulant"], [], sequentialIds("e"));
    const benchExercise = getExercise(bench);
    expect(benchExercise).toBeDefined();
    expect(plan.exercises).toEqual([
      {
        id: "e-1",
        exerciseId: bench,
        measure: "reps",
        sets: 3,
        reps: 10,
        weightKg: startingWeightKg(benchExercise!),
        restSeconds: 90,
      },
      { id: "e-2", exerciseId: "plank", measure: "time", sets: 3, durationSeconds: 30, weightKg: 0, restSeconds: 60 },
      { id: "e-3", exerciseId: "camminata-tapis-roulant", measure: "cardio", sets: 1, durationSeconds: 1200, restSeconds: 0 },
    ]);
  });

  it("riparte dai valori dell'ultima volta", () => {
    const done = makePlan("vecchia", [repsEntry(bench, 4, 8, 25, 120)]);
    const plan = addPlanExercises(createEmptyPlan("p"), [bench], [concludedSession(done, "2026-12-01T18:00:00+01:00")]);
    expect(plan.exercises[0]).toMatchObject({ sets: 4, reps: 8, weightKg: 25, restSeconds: 120 });
  });

  it("salta gli esercizi già nella scheda e quelli sconosciuti", () => {
    const start = makePlan("p", [repsEntry(bench, 3, 10, 20)]);
    const same = addPlanExercises(start, [bench, "non-esiste"], []);
    expect(same).toBe(start);
    const plan = addPlanExercises(start, [curl, curl, bench], [], sequentialIds("e"));
    expect(plan.exercises.map((entry) => entry.exerciseId)).toEqual([bench, curl]);
  });
});

describe("valori di un esercizio", () => {
  const plan = makePlan("p", [repsEntry(bench, 3, 10, 20), timeEntry("plank", 3, 30), cardioEntry("camminata-tapis-roulant", 1, 1200)]);
  const [repsId, timeId, cardioId] = plan.exercises.map((entry) => entry.id) as [string, string, string];

  it("cambia i valori riportandoli nei limiti di §5.2", () => {
    const changed = updatePlanExercise(plan, repsId, { sets: 25, reps: 0, weightKg: 512, restSeconds: -15 });
    expect(changed.exercises[0]).toMatchObject({ sets: 20, reps: 1, weightKg: 500, restSeconds: 0 });
    expect(updatePlanExercise(plan, repsId, { weightKg: 12.3456 }).exercises[0]).toMatchObject({ weightKg: 12.35 });
    expect(updatePlanExercise(plan, timeId, { durationSeconds: 3 }).exercises[1]).toMatchObject({ durationSeconds: 5 });
    expect(updatePlanExercise(plan, cardioId, { durationSeconds: 30 }).exercises[2]).toMatchObject({ durationSeconds: 60 });
    expect(updatePlanExercise(plan, cardioId, { durationSeconds: 99_999 }).exercises[2]).toMatchObject({
      durationSeconds: 10_800,
    });
  });

  it("ignora i campi che il tipo di misura non ha e i valori non numerici", () => {
    expect(updatePlanExercise(plan, cardioId, { weightKg: 10, reps: 12 })).toBe(plan);
    expect(updatePlanExercise(plan, repsId, { reps: Number.NaN, durationSeconds: 30 })).toBe(plan);
    expect(updatePlanExercise(plan, "non-esiste", { sets: 4 })).toBe(plan);
    expect(updatePlanExercise(plan, repsId, { sets: 3 })).toBe(plan);
  });

  it("toglie e sposta gli esercizi", () => {
    expect(removePlanExercise(plan, timeId).exercises.map((entry) => entry.id)).toEqual([repsId, cardioId]);
    expect(removePlanExercise(plan, "non-esiste")).toBe(plan);
    expect(movePlanExercise(plan, repsId, 2).exercises.map((entry) => entry.id)).toEqual([timeId, cardioId, repsId]);
    expect(movePlanExercise(plan, cardioId, -4).exercises.map((entry) => entry.id)).toEqual([cardioId, repsId, timeId]);
    expect(movePlanExercise(plan, timeId, 1)).toBe(plan);
    expect(movePlanExercise(plan, "non-esiste", 0)).toBe(plan);
  });
});

describe("controlli prima di salvare", () => {
  const valid = makePlan("p", [repsEntry(bench, 3, 10, 20)], "Push");

  it("indica il campo e cosa fare", () => {
    expect(planIssues(valid)).toEqual({});
    expect(hasIssues(planIssues(valid))).toBe(false);
    expect(planIssues({ ...valid, name: "   " })).toEqual({ name: "Scrivi un nome per la scheda." });
    expect(planIssues({ ...valid, name: "x".repeat(61) })).toEqual({
      name: "Il nome può avere al massimo 60 caratteri.",
    });
    expect(planIssues({ ...valid, description: "x".repeat(241) })).toEqual({
      description: "La descrizione può avere al massimo 240 caratteri.",
    });
    expect(hasIssues(planIssues({ ...valid, exercises: [] }))).toBe(true);
  });

  it("toglie gli spazi ai lati di nome e descrizione; la scheda risultante supera la validazione", () => {
    const plan = normalizePlan({ ...valid, name: "  Push A ", description: " Petto e spalle  " });
    expect(plan).toMatchObject({ name: "Push A", description: "Petto e spalle" });
    expect(normalizePlan(plan)).toBe(plan);
    expect(parsePlan(plan, "Scheda")).toEqual(plan);
  });
});

describe("elenco delle schede", () => {
  const plans: Plan[] = ["a", "b", "c"].map((id) => makePlan(id, [repsEntry(bench, 3, 10, 20)]));
  const ids = (list: readonly Plan[]) => list.map((plan) => plan.id);

  it("aggiunge, sostituisce, inserisce e toglie", () => {
    const changed = { ...plans[1]!, name: "Nuovo nome" };
    expect(upsertPlan(plans, changed)[1]).toBe(changed);
    expect(ids(upsertPlan(plans, makePlan("d", [])))).toEqual(["a", "b", "c", "d"]);
    expect(ids(insertPlanAfter(plans, makePlan("copia", []), "a"))).toEqual(["a", "copia", "b", "c"]);
    expect(ids(insertPlanAfter(plans, makePlan("copia", []), "non-esiste"))).toEqual(["a", "b", "c", "copia"]);
    expect(ids(removePlan(plans, "b"))).toEqual(["a", "c"]);
    expect(ids(insertPlanAt(removePlan(plans, "b"), plans[1]!, 1))).toEqual(["a", "b", "c"]);
    expect(ids(insertPlanAt(plans, plans[0]!, 9))).toEqual(["b", "c", "a"]);
  });
});

describe("progressione", () => {
  it("applica solo i suggerimenti scelti; quelli applicati spariscono", () => {
    const plan = makePlan("p", [repsEntry(bench, 3, 10, 20), repsEntry(squat, 3, 12, 0), repsEntry(curl, 3, 10, 0)]);
    const sessions = [concludedSession(plan, "2026-12-01T18:00:00+01:00")];
    const suggestions = planProgressionSuggestions(plan, sessions);
    expect(suggestions).toHaveLength(2);

    const one = applyPlanSuggestions(plan, suggestions.slice(0, 1));
    expect(one.exercises.map((entry) => (entry.measure === "reps" ? [entry.reps, entry.weightKg] : null))).toEqual([
      [10, 21],
      [12, 0],
      [10, 0],
    ]);
    expect(planProgressionSuggestions(one, sessions).map((item) => item.entryId)).toEqual([suggestions[1]!.entryId]);

    const all = applyPlanSuggestions(plan, suggestions);
    expect(all.exercises[1]).toMatchObject({ reps: 13 });
    expect(planProgressionSuggestions(all, sessions)).toEqual([]);
    expect(applyPlanSuggestions(plan, [])).toBe(plan);
  });
});
