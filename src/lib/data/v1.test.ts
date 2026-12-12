import { describe, expect, it } from "vitest";
import { v1Entry, v1Exercise, v1Plan, v1Session, v1Set } from "../../../tests/v1-builders";
import { ValidationError } from "../domain/validation";
import {
  convertV1BackupPreferences,
  convertV1Plans,
  convertV1SessionState,
  legacyCompletionPercent,
} from "./v1";

const bench = "distensioni-manubri-panca-piana";

describe("schede della v1", () => {
  it("copia le schede a ripetizioni e trasforma l'icona in categoria", () => {
    const counter = { converted: 0 };
    const [plan] = convertV1Plans([v1Plan([v1Entry(bench)])], counter);
    expect(plan).toEqual({
      id: "plan",
      name: "Full body",
      description: "",
      category: "full-body",
      exercises: [
        { id: `${bench}-0`, exerciseId: bench, measure: "reps", sets: 3, reps: 10, weightKg: 20, restSeconds: 90 },
      ],
    });
    expect(counter.converted).toBe(0);
  });

  it("usa Generica senza icona e una descrizione vuota se manca", () => {
    const plan = { id: "p", name: "Senza icona", exercises: [v1Entry(bench)] };
    const [converted] = convertV1Plans([plan], { converted: 0 });
    expect(converted?.category).toBe("generic");
    expect(converted?.description).toBe("");
  });

  it("formato ripetizioni min–max: il minimo diventa l'obiettivo, col carico iniziale suggerito", () => {
    const legacy = { id: "e", exerciseId: "rematore-bilanciere", sets: 4, repsMin: 8, repsMax: 12, restSeconds: 120 };
    const [plan] = convertV1Plans([v1Plan([legacy])], { converted: 0 });
    expect(plan?.exercises[0]).toEqual({
      id: "e",
      exerciseId: "rematore-bilanciere",
      measure: "reps",
      sets: 4,
      reps: 8,
      weightKg: 10,
      restSeconds: 120,
    });
  });

  it("plank: le ripetizioni erano secondi (§8.6)", () => {
    const counter = { converted: 0 };
    const [plan] = convertV1Plans(
      [v1Plan([v1Entry("plank", { reps: 45, weightKg: 5 }), v1Entry("dead-bug", { id: "x" })])],
      counter,
    );
    expect(plan?.exercises[0]).toEqual({
      id: "plank-0",
      exerciseId: "plank",
      measure: "time",
      sets: 3,
      durationSeconds: 45,
      weightKg: 5,
      restSeconds: 90,
    });
    expect(counter.converted).toBe(1);
  });

  it("plank: una durata sotto il minimo delle schede si porta a 5 secondi", () => {
    const [plan] = convertV1Plans([v1Plan([v1Entry("plank", { reps: 2 })])], { converted: 0 });
    expect(plan?.exercises[0]).toMatchObject({ measure: "time", durationSeconds: 5 });
  });

  it("tapis roulant: le ripetizioni erano minuti e il carico si scarta (§8.6)", () => {
    const counter = { converted: 0 };
    const [plan] = convertV1Plans(
      [v1Plan([v1Entry("camminata-tapis-roulant", { sets: 1, reps: 20, weightKg: 7, restSeconds: 0 })])],
      counter,
    );
    expect(plan?.exercises[0]).toEqual({
      id: "camminata-tapis-roulant-0",
      exerciseId: "camminata-tapis-roulant",
      measure: "cardio",
      sets: 1,
      durationSeconds: 1200,
      restSeconds: 0,
    });
    expect(counter.converted).toBe(1);
  });

  it("rifiuta esercizi sconosciuti e valori fuori dai limiti, con un messaggio chiaro", () => {
    expect(() => convertV1Plans([v1Plan([v1Entry("panca-volante")])], { converted: 0 })).toThrow(
      "Scheda «Full body», esercizio 1: l'esercizio «panca-volante» non esiste nel catalogo.",
    );
    expect(() => convertV1Plans([v1Plan([v1Entry(bench, { reps: 0 })])], { converted: 0 })).toThrow(
      /esercizio 1 \(Distensioni manubri su panca piana\): numero di ripetizioni non valido/,
    );
    expect(() => convertV1Plans([v1Plan([v1Entry(bench)]), v1Plan([v1Entry(bench)])], { converted: 0 })).toThrow(
      "due schede hanno lo stesso id",
    );
  });
});

describe("sessioni della v1", () => {
  const benchSets = [v1Set(1, 10, 20), v1Set(2, 8, 20), v1Set(3, 10, 20, null)];

  it("converte lo storico mantenendo la percentuale salvata", () => {
    const state = {
      version: 1,
      activeSession: null,
      history: [v1Session("s1", [v1Exercise(bench, "Distensioni", 10, benchSets)], { completionPercent: 42 })],
    };
    const { sessions, activeSession } = convertV1SessionState(state, { converted: 0 });
    expect(activeSession).toBeNull();
    expect(sessions).toHaveLength(1);
    const [session] = sessions;
    expect(session).toMatchObject({
      id: "s1",
      planId: "plan",
      planCategory: "full-body",
      status: "completed",
      completionPercent: 42,
      note: "",
      setTimer: null,
    });
    expect(session?.exercises[0]).toEqual({
      id: "v1-1",
      exerciseId: bench,
      exerciseName: "Distensioni",
      group: "Petto",
      setsTarget: 3,
      restSeconds: 90,
      skipped: false,
      note: "",
      measure: "reps",
      repsTarget: 10,
      weightTargetKg: 20,
      sets: benchSets,
    });
  });

  it("senza percentuale salvata usa la formula della v1, calcolata prima della conversione", () => {
    const walk = v1Exercise("camminata-tapis-roulant", "Camminata", 20, [v1Set(1, 20, 0)]);
    const bench3 = v1Exercise(bench, "Distensioni", 10, benchSets);
    // Panca: 10 + 8 su 30; camminata: 20 su 20 → 38 / 50 = 76%.
    const state = { version: 1, activeSession: null, history: [v1Session("s1", [bench3, walk])] };
    const { sessions } = convertV1SessionState(state, { converted: 0 });
    expect(sessions[0]?.completionPercent).toBe(76);
    expect(legacyCompletionPercent([{ setsTarget: 1, repsTarget: 20, sets: [v1Set(1, 25, 0)] }])).toBe(100);
  });

  it("converte le serie di plank e tapis roulant (§8.6)", () => {
    const counter = { converted: 0 };
    const plank = v1Exercise("plank", "Plank", 40, [v1Set(1, 45, 0), v1Set(2, 30, 0, null)]);
    const walk = v1Exercise("camminata-tapis-roulant", "Camminata", 20, [v1Set(1, 25, 5)]);
    const state = { version: 1, activeSession: null, history: [v1Session("s1", [plank, walk])] };
    const [session] = convertV1SessionState(state, counter).sessions;
    expect(session?.exercises[0]).toMatchObject({
      id: "v1-1",
      measure: "time",
      durationTargetSeconds: 40,
      weightTargetKg: 0,
      sets: [
        { number: 1, durationSeconds: 45, weightKg: 0, completedAt: "2026-11-01T18:10:00+01:00" },
        { number: 2, durationSeconds: 30, weightKg: 0, completedAt: null },
      ],
    });
    expect(session?.exercises[1]).toMatchObject({
      id: "v1-2",
      measure: "cardio",
      durationTargetSeconds: 1200,
      sets: [{ number: 1, durationSeconds: 1500, distanceKm: null, completedAt: "2026-11-01T18:10:00+01:00" }],
    });
    expect(session?.exercises[1]).not.toHaveProperty("weightTargetKg");
    expect(counter.converted).toBe(2);
  });

  it("tiene a ripetizioni un esercizio non più nel catalogo", () => {
    const old = v1Exercise("esercizio-rimosso", "Vecchio esercizio", 10, [v1Set(1, 10, 5)]);
    const state = { version: 1, activeSession: null, history: [v1Session("s1", [old])] };
    const [session] = convertV1SessionState(state, { converted: 0 }).sessions;
    expect(session?.exercises[0]).toMatchObject({ measure: "reps", exerciseName: "Vecchio esercizio", repsTarget: 10 });
  });

  it("nello storico una sessione non conclusa diventa parziale", () => {
    const state = {
      version: 1,
      activeSession: null,
      history: [
        v1Session("s1", [v1Exercise(bench, "Distensioni", 10, benchSets)], {
          status: "paused",
          runningSince: 1_700_000_000_000,
          restTimer: { durationSeconds: 90, endsAt: null, remainingSeconds: 30 },
        }),
      ],
    };
    const [session] = convertV1SessionState(state, { converted: 0 }).sessions;
    expect(session).toMatchObject({ status: "partial", runningSince: null, restTimer: null, completionPercent: 60 });
  });

  it("l'allenamento in corso resta attivo, senza percentuale", () => {
    const active = v1Session("live", [v1Exercise(bench, "Distensioni", 10, benchSets)], {
      status: "running",
      endedAt: null,
      runningSince: 1_765_000_000_000,
      selectedExerciseIndex: 0,
      restTimer: { durationSeconds: 90, endsAt: 1_765_000_090_000, remainingSeconds: null, completed: false },
    });
    const { sessions, activeSession } = convertV1SessionState(
      { version: 1, activeSession: active, history: [] },
      { converted: 0 },
    );
    expect(sessions).toEqual([]);
    expect(activeSession).toMatchObject({
      id: "live",
      status: "running",
      runningSince: 1_765_000_000_000,
      completionPercent: null,
      restTimer: { durationSeconds: 90, endsAt: 1_765_000_090_000, remainingSeconds: null, completed: false },
    });
  });

  it("ordina lo storico per data e rifiuta id ripetuti", () => {
    const later = v1Session("later", [v1Exercise(bench, "D", 10, benchSets)], {
      startedAt: "2026-11-03T18:00:00Z",
      completionPercent: 50,
    });
    const earlier = v1Session("earlier", [v1Exercise(bench, "D", 10, benchSets)], { completionPercent: 50 });
    const { sessions } = convertV1SessionState({ version: 1, activeSession: null, history: [later, earlier] }, {
      converted: 0,
    });
    expect(sessions.map((session) => session.id)).toEqual(["earlier", "later"]);
    expect(() =>
      convertV1SessionState({ version: 1, activeSession: null, history: [earlier, earlier] }, { converted: 0 }),
    ).toThrow("due sessioni hanno lo stesso id");
  });

  it("rifiuta uno storico in un formato sconosciuto", () => {
    expect(() => convertV1SessionState({ version: 2, history: [] }, { converted: 0 })).toThrow(ValidationError);
    expect(() => convertV1SessionState([], { converted: 0 })).toThrow("Storico: il formato non è valido.");
  });
});

describe("preferenze di un backup v1", () => {
  it("tiene solo quelle che esistono ancora", () => {
    expect(
      convertV1BackupPreferences({
        version: 1,
        accentTheme: "lime",
        colorMode: "light",
        highContrast: false,
        reduceMotion: true,
        restDays: [0, 6],
        weeklyGoal: 4,
        restAlert: false,
      }),
    ).toEqual({ appearance: "light", restDays: [0, 6], weeklyGoal: 4, restAlert: false });
    expect(convertV1BackupPreferences(undefined)).toEqual({});
  });

  it("rifiuta valori non validi", () => {
    expect(() => convertV1BackupPreferences({ version: 1, weeklyGoal: 9 })).toThrow("obiettivo settimanale non valido");
    expect(() => convertV1BackupPreferences({ version: 1, restDays: [7] })).toThrow("giorni di riposo non validi");
  });
});
