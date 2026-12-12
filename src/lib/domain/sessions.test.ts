import { describe, expect, it } from "vitest";
import { cardioEntry, concludedSession, makePlan, repsEntry, timeEntry } from "../../../tests/builders";
import {
  completionPercent,
  countCompletedSets,
  countsAsWorkout,
  findNewRecords,
  lastPerformance,
  sessionPercent,
  sessionVolume,
} from "./sessions";
import type { CardioSessionExercise, RepsSessionExercise, TimeSessionExercise } from "./types";

const bench = "distensioni-manubri-panca-piana";
const squat = "squat-corpo-libero";

const mixedPlan = makePlan("misto", [
  repsEntry(bench, 3, 10, 20),
  timeEntry("plank", 1, 30),
  cardioEntry("camminata-tapis-roulant", 1, 1200),
]);

describe("completionPercent (§7.9)", () => {
  it("dà a ogni serie lo stesso peso, con credito al massimo pieno", () => {
    const session = concludedSession(mixedPlan, "2026-12-01T18:00:00+01:00", {
      status: "partial",
      edit: ([reps, time, cardio]) => {
        const repsSets = (reps as RepsSessionExercise).sets;
        repsSets[1]!.reps = 5; // metà dell'obiettivo
        repsSets[2]!.completedAt = null; // non completata
        (time as TimeSessionExercise).sets[0]!.durationSeconds = 45; // oltre l'obiettivo: conta 1
        (cardio as CardioSessionExercise).sets[0]!.durationSeconds = 600; // metà
      },
    });
    // Crediti: 1 + 0,5 + 0 + 1 + 0,5 = 3 su 5 serie.
    expect(completionPercent(session)).toBe(60);
  });

  it("arrotonda all'intero", () => {
    const session = concludedSession(makePlan("p", [repsEntry(bench, 3, 10, 20)]), "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        exercise!.sets[2]!.completedAt = null;
      },
    });
    expect(completionPercent(session)).toBe(67);
  });

  it("conta come mancanti le serie non completate di un esercizio saltato", () => {
    const plan = makePlan("p", [repsEntry(bench, 2, 10, 20), repsEntry(squat, 2, 12, 0)]);
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00", {
      edit: ([, skipped]) => {
        skipped!.skipped = true;
        skipped!.sets[0]!.completedAt = "2026-12-01T18:20:00+01:00";
        skipped!.sets[1]!.completedAt = null;
      },
    });
    // 2 serie piene + 1 completata prima di saltare + 1 mancante = 3 su 4.
    expect(completionPercent(session)).toBe(75);
  });

  it("vale 0 senza serie", () => {
    const session = concludedSession(makePlan("p", [repsEntry(bench, 1, 10, 20)]), "2026-12-01T18:00:00+01:00");
    session.exercises = [];
    expect(completionPercent(session)).toBe(0);
  });

  it("per le sessioni concluse usa il valore salvato", () => {
    const session = concludedSession(makePlan("p", [repsEntry(bench, 3, 10, 20)]), "2026-12-01T18:00:00+01:00");
    session.completionPercent = 42;
    expect(sessionPercent(session)).toBe(42);
    session.completionPercent = null;
    expect(sessionPercent(session)).toBe(100);
  });
});

describe("serie e allenamenti", () => {
  it("conta le serie completate e riconosce un allenamento fatto", () => {
    const session = concludedSession(makePlan("p", [repsEntry(bench, 3, 10, 20)]), "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        exercise!.sets[0]!.completedAt = null;
      },
    });
    expect(countCompletedSets(session)).toBe(2);
    expect(countsAsWorkout(session)).toBe(true);
    const empty = concludedSession(makePlan("p", [repsEntry(bench, 3, 10, 20)]), "2026-12-02T18:00:00+01:00", {
      completeAll: false,
      status: "partial",
    });
    expect(countsAsWorkout(empty)).toBe(false);
  });
});

describe("sessionVolume (§7.6)", () => {
  it("somma carico × ripetizioni delle serie completate dei soli esercizi a ripetizioni", () => {
    const plan = makePlan("p", [repsEntry(bench, 3, 10, 20), timeEntry("plank", 2, 30, 10)]);
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        exercise!.sets[2]!.completedAt = null;
      },
    });
    expect(sessionVolume(session)).toBe(400);
  });
});

describe("lastPerformance", () => {
  const plan = makePlan("p", [repsEntry(bench, 3, 10, 20)]);
  const older = concludedSession(plan, "2026-11-01T18:00:00+01:00", { id: "older" });
  const newer = concludedSession(plan, "2026-11-20T18:00:00+01:00", { id: "newer" });
  const notDone = concludedSession(plan, "2026-11-25T18:00:00+01:00", {
    id: "not-done",
    completeAll: false,
    status: "partial",
  });

  it("trova la sessione più recente con serie completate dell'esercizio", () => {
    expect(lastPerformance(bench, [older, notDone, newer])?.session.id).toBe("newer");
  });

  it("può escludere una sessione", () => {
    expect(lastPerformance(bench, [older, newer], "newer")?.session.id).toBe("older");
  });

  it("restituisce null se l'esercizio non è mai stato eseguito", () => {
    expect(lastPerformance(squat, [older, newer])).toBeNull();
  });
});

describe("findNewRecords (§7.7)", () => {
  const benchPlan = (weightKg: number) => makePlan("p", [repsEntry(bench, 2, 10, weightKg)]);

  it("segnala un carico massimo oltre il precedente", () => {
    const before = concludedSession(benchPlan(20), "2026-11-01T18:00:00+01:00", { id: "a" });
    const now = concludedSession(benchPlan(22.5), "2026-11-08T18:00:00+01:00", { id: "b" });
    expect(findNewRecords(now, [before, now])).toEqual([
      { exerciseId: bench, exerciseName: "Distensioni manubri su panca piana", measure: "reps", weightKg: 22.5, previousWeightKg: 20 },
    ]);
  });

  it("non segnala nulla a parità, al primo utilizzo o senza carico", () => {
    const before = concludedSession(benchPlan(20), "2026-11-01T18:00:00+01:00", { id: "a" });
    const same = concludedSession(benchPlan(20), "2026-11-08T18:00:00+01:00", { id: "b" });
    expect(findNewRecords(same, [before])).toEqual([]);
    expect(findNewRecords(same, [])).toEqual([]);
    const squatPlan = makePlan("s", [repsEntry(squat, 3, 12, 0)]);
    const squatBefore = concludedSession(squatPlan, "2026-11-01T18:00:00+01:00", { id: "c" });
    const squatNow = concludedSession(squatPlan, "2026-11-08T18:00:00+01:00", { id: "d" });
    expect(findNewRecords(squatNow, [squatBefore])).toEqual([]);
  });

  it("conta come precedente anche il corpo libero", () => {
    const before = concludedSession(benchPlan(0), "2026-11-01T18:00:00+01:00", { id: "a" });
    const now = concludedSession(benchPlan(5), "2026-11-08T18:00:00+01:00", { id: "b" });
    expect(findNewRecords(now, [before])).toHaveLength(1);
  });

  it("usa la serie più lunga per gli esercizi a tempo", () => {
    const plankPlan = makePlan("t", [timeEntry("plank", 2, 30)]);
    const before = concludedSession(plankPlan, "2026-11-01T18:00:00+01:00", { id: "a" });
    const now = concludedSession(plankPlan, "2026-11-08T18:00:00+01:00", {
      id: "b",
      edit: ([exercise]) => {
        (exercise as TimeSessionExercise).sets[1]!.durationSeconds = 50;
      },
    });
    expect(findNewRecords(now, [before])).toEqual([
      { exerciseId: "plank", exerciseName: "Plank sugli avambracci", measure: "time", durationSeconds: 50, previousDurationSeconds: 30 },
    ]);
  });

  it("usa la distanza totale per il cardio, solo se c'è una distanza precedente", () => {
    const cardioPlan = makePlan("c", [cardioEntry("camminata-tapis-roulant", 2, 600)]);
    const withDistance = (id: string, startedAt: string, distances: (number | null)[]) =>
      concludedSession(cardioPlan, startedAt, {
        id,
        edit: ([exercise]) => {
          (exercise as CardioSessionExercise).sets.forEach((set, index) => {
            set.distanceKm = distances[index] ?? null;
          });
        },
      });
    const noDistance = withDistance("a", "2026-11-01T18:00:00+01:00", [null, null]);
    const first = withDistance("b", "2026-11-08T18:00:00+01:00", [1.5, 1.2]);
    expect(findNewRecords(first, [noDistance])).toEqual([]);

    const second = withDistance("c", "2026-11-15T18:00:00+01:00", [1.6, 1.3]);
    expect(findNewRecords(second, [noDistance, first])).toEqual([
      { exerciseId: "camminata-tapis-roulant", exerciseName: "Camminata su tapis roulant", measure: "cardio", distanceKm: 2.9, previousDistanceKm: 2.7 },
    ]);
  });

  it("non inventa record per gli arrotondamenti dei decimali", () => {
    const cardioPlan = makePlan("c", [cardioEntry("camminata-tapis-roulant", 2, 600)]);
    const before = concludedSession(cardioPlan, "2026-11-01T18:00:00+01:00", {
      id: "a",
      edit: ([exercise]) => {
        (exercise as CardioSessionExercise).sets[0]!.distanceKm = 0.3;
      },
    });
    const now = concludedSession(cardioPlan, "2026-11-08T18:00:00+01:00", {
      id: "b",
      edit: ([exercise]) => {
        const sets = (exercise as CardioSessionExercise).sets;
        sets[0]!.distanceKm = 0.1;
        sets[1]!.distanceKm = 0.2;
      },
    });
    expect(findNewRecords(now, [before])).toEqual([]);
  });
});
