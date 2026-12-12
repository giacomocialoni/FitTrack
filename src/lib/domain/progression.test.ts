import { describe, expect, it } from "vitest";
import { cardioEntry, concludedSession, makePlan, repsEntry, timeEntry } from "../../../tests/builders";
import {
  applySuggestion,
  nextStep,
  planProgressionSuggestions,
  progressionSuggestion,
} from "./progression";
import type { PlanExercise, RepsSessionExercise, TimeSessionExercise } from "./types";

const bench = "distensioni-manubri-panca-piana";
const curl = "curl-manubri";
const squat = "squat-corpo-libero";

describe("nextStep: la tabella della §7.5", () => {
  it.each([
    [37.5, 39.5],
    [8, 8.5],
    [13, 13.5],
    [25, 26.5],
    [2, 2.5],
    [12.3, 12.8],
    [499.8, 500],
  ])("carico %d kg → %d kg", (weightKg, expected) => {
    expect(nextStep(repsEntry(bench, 3, 10, weightKg))).toEqual({ field: "weightKg", value: expected });
  });

  it("non supera i 500 kg", () => {
    expect(nextStep(repsEntry(bench, 3, 10, 500))).toBeNull();
  });

  it("con carico vale la prima riga anche per gli esercizi a tempo", () => {
    expect(nextStep(timeEntry("plank", 3, 30, 10))).toEqual({ field: "weightKg", value: 10.5 });
  });

  it("aggiunge una ripetizione agli esercizi a corpo libero senza carico, fino a 100", () => {
    expect(nextStep(repsEntry(squat, 3, 12, 0))).toEqual({ field: "reps", value: 13 });
    expect(nextStep(repsEntry(squat, 3, 100, 0))).toBeNull();
  });

  it("non suggerisce nulla a un esercizio con attrezzi lasciato a 0 kg", () => {
    expect(nextStep(repsEntry(curl, 3, 10, 0))).toBeNull();
  });

  it.each([
    [30, 35],
    [60, 65],
    [120, 130],
    [3590, 3600],
  ])("tempo %d s senza carico → %d s", (seconds, expected) => {
    expect(nextStep(timeEntry("plank", 3, seconds))).toEqual({ field: "durationSeconds", value: expected });
  });

  it("non supera un'ora per gli esercizi a tempo", () => {
    expect(nextStep(timeEntry("plank", 3, 3600))).toBeNull();
  });

  it.each([
    [300, 360],
    [600, 660],
    [1200, 1320],
    [10_700, 10_800],
  ])("cardio %d s → %d s", (seconds, expected) => {
    expect(nextStep(cardioEntry("camminata-tapis-roulant", 1, seconds))).toEqual({
      field: "durationSeconds",
      value: expected,
    });
  });

  it("non supera tre ore per il cardio", () => {
    expect(nextStep(cardioEntry("camminata-tapis-roulant", 1, 10_800))).toBeNull();
  });
});

describe("progressionSuggestion: quando c'è un suggerimento", () => {
  const entry = repsEntry(bench, 3, 10, 20);
  const plan = makePlan("p", [entry]);

  it("se l'ultima sessione completata ha raggiunto tutti gli obiettivi", () => {
    const sessions = [concludedSession(plan, "2026-12-01T18:00:00+01:00")];
    expect(progressionSuggestion(plan, entry, sessions)).toEqual({ field: "weightKg", value: 21 });
  });

  it("non se una serie è sotto l'obiettivo o non completata", () => {
    const below = concludedSession(plan, "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        (exercise as RepsSessionExercise).sets[2]!.reps = 9;
      },
    });
    expect(progressionSuggestion(plan, entry, [below])).toBeNull();
    const incomplete = concludedSession(plan, "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        exercise!.sets[2]!.completedAt = null;
      },
    });
    expect(progressionSuggestion(plan, entry, [incomplete])).toBeNull();
  });

  it("guarda solo l'ultima sessione completata, ignorando le parziali", () => {
    const olderMet = concludedSession(plan, "2026-11-01T18:00:00+01:00");
    const newerMissed = concludedSession(plan, "2026-11-08T18:00:00+01:00", {
      edit: ([exercise]) => {
        (exercise as RepsSessionExercise).sets[0]!.reps = 8;
      },
    });
    expect(progressionSuggestion(plan, entry, [olderMet, newerMissed])).toBeNull();

    const partialLater = concludedSession(plan, "2026-11-15T18:00:00+01:00", { status: "partial" });
    expect(progressionSuggestion(plan, entry, [olderMet, partialLater])).toEqual({
      field: "weightKg",
      value: 21,
    });
  });

  it("non se gli obiettivi della scheda sono cambiati nel frattempo", () => {
    const sessions = [concludedSession(plan, "2026-12-01T18:00:00+01:00")];
    const changed = { ...entry, weightKg: 22 };
    expect(progressionSuggestion({ ...plan, exercises: [changed] }, changed, sessions)).toBeNull();
    const moreSets = { ...entry, sets: 4 };
    expect(progressionSuggestion({ ...plan, exercises: [moreSets] }, moreSets, sessions)).toBeNull();
  });

  it("ignora le sessioni di altre schede e gli allenamenti liberi", () => {
    const other = makePlan("altra", [entry]);
    const fromOther = concludedSession(other, "2026-12-01T18:00:00+01:00");
    const free = { ...concludedSession(plan, "2026-12-02T18:00:00+01:00"), planId: null };
    expect(progressionSuggestion(plan, entry, [fromOther, free])).toBeNull();
  });

  it("vale anche se durante l'allenamento è stata aggiunta una serie, non se ne è stata tolta una", () => {
    const added = concludedSession(plan, "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        const sets = (exercise as RepsSessionExercise).sets;
        sets.push({ ...sets[2]!, number: 4 });
      },
    });
    expect(progressionSuggestion(plan, entry, [added])).toEqual({ field: "weightKg", value: 21 });
    const removed = concludedSession(plan, "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        exercise!.sets.pop();
      },
    });
    expect(progressionSuggestion(plan, entry, [removed])).toBeNull();
  });

  it("confronta la durata per gli esercizi a tempo", () => {
    const plank = timeEntry("plank", 3, 30);
    const plankPlan = makePlan("t", [plank]);
    const met = concludedSession(plankPlan, "2026-12-01T18:00:00+01:00");
    expect(progressionSuggestion(plankPlan, plank, [met])).toEqual({ field: "durationSeconds", value: 35 });
    const short = concludedSession(plankPlan, "2026-12-01T18:00:00+01:00", {
      edit: ([exercise]) => {
        (exercise as TimeSessionExercise).sets[1]!.durationSeconds = 25;
      },
    });
    expect(progressionSuggestion(plankPlan, plank, [short])).toBeNull();
  });
});

describe("planProgressionSuggestions e applySuggestion", () => {
  it("elenca i suggerimenti esercizio per esercizio e li applica uno alla volta", () => {
    const entries: PlanExercise[] = [repsEntry(bench, 3, 10, 20), repsEntry(squat, 3, 12, 0), repsEntry(curl, 3, 10, 0)];
    const plan = makePlan("p", entries);
    const suggestions = planProgressionSuggestions(plan, [concludedSession(plan, "2026-12-01T18:00:00+01:00")]);
    expect(suggestions).toEqual([
      { entryId: entries[0]!.id, suggestion: { field: "weightKg", value: 21 } },
      { entryId: entries[1]!.id, suggestion: { field: "reps", value: 13 } },
    ]);
    expect(applySuggestion(entries[0]!, suggestions[0]!.suggestion)).toMatchObject({ weightKg: 21, reps: 10 });
    expect(applySuggestion(entries[1]!, suggestions[1]!.suggestion)).toMatchObject({ reps: 13, weightKg: 0 });
    expect(applySuggestion(timeEntry("plank", 3, 30), { field: "durationSeconds", value: 35 })).toMatchObject({
      durationSeconds: 35,
    });
  });
});
