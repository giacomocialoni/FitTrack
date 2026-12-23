import { describe, expect, it } from "vitest";
import { cardioEntry, makePlan, repsEntry, sequentialIds, timeEntry } from "../../../tests/builders";
import { createSessionFromPlan } from "../domain/plans";
import type { SessionExercise } from "../domain/types";
import {
  describeCompletedSets,
  describeDaysAgo,
  describePlanEntry,
  describeProgress,
  describeRecord,
  describeRest,
  describeSet,
  describeSetParts,
  describeSuggestion,
  describeTarget,
  formatKm,
} from "./describe";

const session = createSessionFromPlan(
  makePlan("p", [
    repsEntry("panca-piana-bilanciere", 3, 8, 42.5, 90),
    repsEntry("dead-bug", 2, 12, 0, 45),
    timeEntry("plank", 2, 45, 5, 60),
    cardioEntry("camminata-tapis-roulant", 1, 1200),
  ]),
  Date.parse("2026-12-13T10:00:00+01:00"),
  sequentialIds("s"),
);
const [bench, deadBug, plank, walk] = session.exercises as [
  SessionExercise,
  SessionExercise,
  SessionExercise,
  SessionExercise,
];

describe("obiettivi e serie a parole", () => {
  it("descrive l'obiettivo secondo il tipo di misura", () => {
    expect(describeTarget(bench)).toBe("3 × 8 · 42,5 kg");
    expect(describeTarget(deadBug)).toBe("2 × 12");
    expect(describeTarget(plank)).toBe("2 × 45 s · 5 kg");
    expect(describeTarget(walk)).toBe("1 × 20 min");
    expect(describePlanEntry(repsEntry("panca-piana-bilanciere", 4, 10, 40))).toBe("4 × 10 · 40 kg");
    expect(describePlanEntry(timeEntry("plank", 3, 60))).toBe("3 × 1 min");
    expect(describePlanEntry(cardioEntry("camminata-tapis-roulant", 1, 1800))).toBe("1 × 30 min");
    expect(describeRest(90)).toBe("recupero 1 min 30 s");
    expect(describeRest(0)).toBe("senza recupero");
  });

  it("descrive una serie, col RIR e la distanza quando ci sono", () => {
    expect(describeSet(bench, 0)).toBe("42,5 kg × 8");
    expect(describeSet({ ...bench, sets: [{ number: 1, reps: 6, weightKg: 40, rir: 2, completedAt: null }] } as SessionExercise, 0)).toBe(
      "40 kg × 6 · RIR 2",
    );
    expect(describeSet(deadBug, 1)).toBe("12 ripetizioni");
    expect(describeSet(plank, 0)).toBe("45 s · 5 kg");
    expect(describeSet({ ...walk, sets: [{ number: 1, durationSeconds: 1500, distanceKm: 2.45, completedAt: null }] } as SessionExercise, 0)).toBe(
      "25 min · 2,45 km",
    );
    expect(describeSet(bench, 9)).toBe("");
  });

  it("nelle righe dell'allenamento separa il risultato dal resto, anche in breve", () => {
    const heavy = { ...bench, sets: [{ number: 1, reps: 6, weightKg: 142.5, rir: 0, completedAt: null }] } as SessionExercise;
    expect(describeSetParts(heavy, 0)).toEqual({ main: "142,5 kg × 6", detail: "RIR 0" });
    expect(describeSetParts(heavy, 0, true)).toEqual({ main: "142,5 × 6", detail: "RIR 0" });
    expect(describeSetParts(deadBug, 0)).toEqual({ main: "12 ripetizioni", detail: null });
    expect(describeSetParts(deadBug, 0, true)).toEqual({ main: "12 rip", detail: null });
    expect(describeSetParts(plank, 0, true)).toEqual({ main: "45 s", detail: "5 kg" });
    const run = { ...walk, sets: [{ number: 1, durationSeconds: 1500, distanceKm: 2.45, completedAt: null }] } as SessionExercise;
    expect(describeSetParts(run, 0)).toEqual({ main: "25 min", detail: "2,45 km" });
    expect(describeSetParts(walk, 0)).toEqual({ main: "20 min", detail: null });
    expect(describeSetParts(bench, 9)).toBeNull();
  });

  it("elenca le serie completate e l'avanzamento", () => {
    const started = {
      ...bench,
      sets: bench.sets.map((set, index) => (index === 0 ? { ...set, completedAt: "2026-12-13T09:05:00.000Z" } : set)),
    } as SessionExercise;
    expect(describeCompletedSets(started)).toEqual(["42,5 kg × 8"]);
    expect(describeProgress(started)).toBe("1/3 serie");
    expect(describeProgress({ ...started, skipped: true })).toBe("Saltato");
    const done = { ...walk, sets: walk.sets.map((set) => ({ ...set, completedAt: "2026-12-13T09:30:00.000Z" })) } as SessionExercise;
    expect(describeProgress(done)).toBe("Completato");
  });

  it("descrive i nuovi record", () => {
    const base = { exerciseId: "x", exerciseName: "X" };
    expect(describeRecord({ ...base, measure: "reps", weightKg: 42.5, previousWeightKg: 40 })).toBe("42,5 kg, prima 40 kg");
    expect(describeRecord({ ...base, measure: "time", durationSeconds: 75, previousDurationSeconds: 60 })).toBe(
      "1 min 15 s, prima 1 min",
    );
    expect(describeRecord({ ...base, measure: "cardio", distanceKm: 5.2, previousDistanceKm: 4.8 })).toBe(
      "5,2 km, prima 4,8 km",
    );
    expect(formatKm(3)).toBe("3 km");
  });
});

describe("suggerimenti di progressione", () => {
  it("mostra il valore di oggi e quello proposto", () => {
    expect(describeSuggestion(repsEntry("panca-piana-bilanciere", 3, 8, 52.5), { field: "weightKg", value: 55 })).toBe(
      "Carico 52,5 → 55 kg",
    );
    expect(describeSuggestion(repsEntry("squat-corpo-libero", 3, 12, 0), { field: "reps", value: 13 })).toBe(
      "Ripetizioni 12 → 13",
    );
    expect(describeSuggestion(timeEntry("plank", 3, 45), { field: "durationSeconds", value: 50 })).toBe(
      "Durata 45 s → 50 s",
    );
    expect(
      describeSuggestion(cardioEntry("camminata-tapis-roulant", 1, 1200), { field: "durationSeconds", value: 1320 }),
    ).toBe("Durata 20 min → 22 min");
  });
});

describe("quando", () => {
  it("dice oggi, ieri, oppure quanti giorni fa", () => {
    expect(describeDaysAgo(0)).toBe("oggi");
    expect(describeDaysAgo(1)).toBe("ieri");
    expect(describeDaysAgo(12)).toBe("12 giorni fa");
    expect(describeDaysAgo(null)).toBe("mai");
  });
});
