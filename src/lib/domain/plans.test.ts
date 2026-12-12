import { describe, expect, it } from "vitest";
import {
  cardioEntry,
  concludedSession,
  makePlan,
  repsEntry,
  sequentialIds,
  timeEntry,
} from "../../../tests/builders";
import {
  copyName,
  countPlanSets,
  createSessionFromPlan,
  duplicatePlan,
  estimatePlanMinutes,
  plansBySuggestion,
  proposedPlanExercise,
} from "./plans";
import type { Plan, TimeSessionExercise } from "./types";

const bench = "distensioni-manubri-panca-piana";

describe("estimatePlanMinutes (§7.3)", () => {
  it("calcola serie × (lavoro + recupero) + 60 s e arrotonda ai 5 minuti", () => {
    // 3 × (10 × 4 + 90) + 60 = 450 s = 7,5 min → 10 min.
    expect(estimatePlanMinutes(makePlan("a", [repsEntry(bench, 3, 10, 20, 90)]))).toBe(10);
    // 3 × (30 + 60) + 60 = 330 s = 5,5 min → 5 min.
    expect(estimatePlanMinutes(makePlan("b", [timeEntry("plank", 3, 30)]))).toBe(5);
    // 1 × (1200 + 0) + 60 = 1260 s = 21 min → 20 min.
    expect(estimatePlanMinutes(makePlan("c", [cardioEntry("camminata-tapis-roulant", 1, 1200)]))).toBe(20);
  });

  it("somma gli esercizi", () => {
    const plan = makePlan("d", [
      repsEntry(bench, 3, 10, 20, 90),
      timeEntry("plank", 3, 30),
      cardioEntry("camminata-tapis-roulant", 1, 1200),
    ]);
    // 450 + 330 + 1260 = 2040 s = 34 min → 35 min.
    expect(estimatePlanMinutes(plan)).toBe(35);
    expect(countPlanSets(plan)).toBe(7);
  });

  it("non scende sotto i 5 minuti", () => {
    expect(estimatePlanMinutes(makePlan("e", [repsEntry(bench, 1, 1, 20, 0)]))).toBe(5);
  });
});

describe("plansBySuggestion (§7.4)", () => {
  const a = makePlan("a", [repsEntry(bench, 3, 10, 20)]);
  const b = makePlan("b", [repsEntry(bench, 3, 10, 20)]);
  const c = makePlan("c", [repsEntry(bench, 3, 10, 20)]);
  const empty: Plan = { ...makePlan("vuota", []), exercises: [] };

  it("mette prima le schede mai fatte, nell'ordine delle schede", () => {
    const sessions = [concludedSession(b, "2026-12-01T18:00:00+01:00")];
    expect(plansBySuggestion([a, b, c], sessions).map((plan) => plan.id)).toEqual(["a", "c", "b"]);
  });

  it("poi la scheda fatta meno di recente, anche con sessioni parziali", () => {
    const sessions = [
      concludedSession(a, "2026-12-03T18:00:00+01:00"),
      concludedSession(b, "2026-12-01T18:00:00+01:00", { status: "partial" }),
      concludedSession(c, "2026-12-02T18:00:00+01:00"),
    ];
    expect(plansBySuggestion([a, b, c], sessions).map((plan) => plan.id)).toEqual(["b", "c", "a"]);
  });

  it("confronta gli istanti anche con fusi orari diversi nel testo", () => {
    const sessions = [
      concludedSession(a, "2026-12-01T19:30:00+01:00"),
      concludedSession(b, "2026-12-01T18:45:00Z"),
    ];
    // 19:30 a Roma sono le 18:30 UTC: la scheda A è la meno recente.
    expect(plansBySuggestion([a, b], sessions).map((plan) => plan.id)).toEqual(["a", "b"]);
  });

  it("esclude le schede senza esercizi", () => {
    expect(plansBySuggestion([empty, a], []).map((plan) => plan.id)).toEqual(["a"]);
  });
});

describe("duplicatePlan e copyName (§6.4)", () => {
  it("aggiunge \" (copia)\" restando entro 60 caratteri", () => {
    expect(copyName("Full body")).toBe("Full body (copia)");
    const long = "A".repeat(60);
    expect(copyName(long)).toBe(`${"A".repeat(52)} (copia)`);
    expect(copyName(long)).toHaveLength(60);
  });

  it("non lascia spazi doppi né caratteri spezzati", () => {
    expect(copyName(`${"A".repeat(51)} B`)).toBe(`${"A".repeat(51)} (copia)`);
    const withEmoji = `${"A".repeat(51)}💪`;
    expect(copyName(withEmoji)).toBe(`${"A".repeat(51)} (copia)`);
  });

  it("assegna nuovi id a scheda ed esercizi", () => {
    const plan = makePlan("orig", [repsEntry(bench, 3, 10, 20), timeEntry("plank", 3, 30)]);
    const copy = duplicatePlan(plan, sequentialIds("nuovo"));
    expect(copy.id).toBe("nuovo-1");
    expect(copy.exercises.map((entry) => entry.id)).toEqual(["nuovo-2", "nuovo-3"]);
    expect(copy.exercises.map(({ id: _id, ...rest }) => rest)).toEqual(
      plan.exercises.map(({ id: _id, ...rest }) => rest),
    );
    expect(plan.id).toBe("orig");
  });
});

describe("proposedPlanExercise (§7.11)", () => {
  it("usa i valori predefiniti per un esercizio mai eseguito", () => {
    expect(proposedPlanExercise("panca-piana-bilanciere", [], "x")).toEqual({
      id: "x", exerciseId: "panca-piana-bilanciere", measure: "reps", sets: 3, reps: 10, weightKg: 10, restSeconds: 90,
    });
    expect(proposedPlanExercise("plank", [], "y")).toEqual({
      id: "y", exerciseId: "plank", measure: "time", sets: 3, durationSeconds: 30, weightKg: 0, restSeconds: 60,
    });
    expect(proposedPlanExercise("camminata-tapis-roulant", [], "z")).toEqual({
      id: "z", exerciseId: "camminata-tapis-roulant", measure: "cardio", sets: 1, durationSeconds: 1200, restSeconds: 0,
    });
  });

  it("riprende serie, obiettivo, carico e recupero dell'ultima esecuzione", () => {
    const old = concludedSession(makePlan("p", [repsEntry(bench, 3, 10, 12, 90)]), "2026-11-01T18:00:00+01:00");
    const recent = concludedSession(makePlan("q", [repsEntry(bench, 4, 8, 16, 120)]), "2026-11-10T18:00:00+01:00");
    expect(proposedPlanExercise(bench, [recent, old], "x")).toEqual({
      id: "x", exerciseId: bench, measure: "reps", sets: 4, reps: 8, weightKg: 16, restSeconds: 120,
    });
  });

  it("riporta nei limiti della scheda i valori dello storico", () => {
    const session = concludedSession(makePlan("p", [timeEntry("plank", 2, 30)]), "2026-11-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        (exercise as TimeSessionExercise).durationTargetSeconds = 3;
      },
    });
    const proposed = proposedPlanExercise("plank", [session], "x");
    expect(proposed).toMatchObject({ measure: "time", sets: 2, durationSeconds: 5 });
  });

  it("rifiuta un esercizio sconosciuto", () => {
    expect(() => proposedPlanExercise("non-esiste", [])).toThrow("non-esiste");
  });
});

describe("createSessionFromPlan", () => {
  it("copia la scheda e precompila ogni serie con l'obiettivo", () => {
    const plan = makePlan("p", [repsEntry(bench, 2, 10, 20), timeEntry("plank", 1, 45, 5), cardioEntry("camminata-tapis-roulant", 1, 900)]);
    const now = Date.parse("2026-12-12T18:00:00+01:00");
    const session = createSessionFromPlan(plan, now, sequentialIds("s"));
    expect(session).toMatchObject({
      id: "s-1", planId: "p", planName: plan.name, planCategory: "generic", status: "running",
      runningSince: now, elapsedSeconds: 0, completionPercent: null, note: "", restTimer: null, setTimer: null,
    });
    expect(session.startedAt).toBe(new Date(now).toISOString());
    expect(session.exercises.map((exercise) => exercise.id)).toEqual(["s-2", "s-3", "s-4"]);
    expect(session.exercises[0]).toMatchObject({
      measure: "reps", exerciseName: "Distensioni manubri su panca piana", group: "Petto",
      setsTarget: 2, repsTarget: 10, weightTargetKg: 20,
      sets: [
        { number: 1, reps: 10, weightKg: 20, rir: null, completedAt: null },
        { number: 2, reps: 10, weightKg: 20, rir: null, completedAt: null },
      ],
    });
    expect(session.exercises[1]).toMatchObject({
      measure: "time", durationTargetSeconds: 45, weightTargetKg: 5,
      sets: [{ number: 1, durationSeconds: 45, weightKg: 5, completedAt: null }],
    });
    expect(session.exercises[2]).toMatchObject({
      measure: "cardio", durationTargetSeconds: 900,
      sets: [{ number: 1, durationSeconds: 900, distanceKm: null, completedAt: null }],
    });
  });

  it("resta indipendente dalla scheda", () => {
    const plan = makePlan("p", [repsEntry(bench, 2, 10, 20)]);
    const session = createSessionFromPlan(plan, Date.now());
    (plan.exercises[0] as { reps: number }).reps = 99;
    expect(session.exercises[0]).toMatchObject({ repsTarget: 10 });
  });
});
