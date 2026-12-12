import { describe, expect, it } from "vitest";
import { cardioEntry, concludedSession, makePlan, repsEntry, timeEntry } from "../../../tests/builders";
import { createSessionFromPlan } from "../domain/plans";
import { type AppData, emptyAppData } from "../domain/types";
import {
  ImportError,
  backupFileName,
  createBackup,
  createCatalogExport,
  createPlansFile,
  parseImportData,
  parseImportText,
  toJsonText,
} from "./formats";

const bench = "distensioni-manubri-panca-piana";
const plan = {
  ...makePlan(
    "p",
    [repsEntry(bench, 3, 10, 20), timeEntry("plank", 3, 30), cardioEntry("camminata-tapis-roulant", 1, 1200)],
    "Full body",
  ),
  category: "full-body" as const,
};
const now = new Date("2026-12-13T10:00:00+01:00");

function sampleData(): AppData {
  return {
    plans: [plan],
    sessions: [concludedSession(plan, "2026-12-01T18:00:00+01:00", { id: "s1" })],
    activeSession: createSessionFromPlan(plan, Date.parse("2026-12-12T18:00:00+01:00"), () => crypto.randomUUID()),
    bodyWeight: [{ id: "w1", measuredAt: "2026-12-01T07:00:00+01:00", weightKg: 76.4 }],
    creatine: ["2026-12-01", "2026-12-02"],
    preferences: { weeklyGoal: 4, restDays: [0], lastBackupAt: "2026-11-01T10:00:00.000Z" },
  };
}

describe("esportazione", () => {
  it("nei file le schede non riportano il tipo di misura", () => {
    const file = createPlansFile([plan], now);
    expect(file).toMatchObject({ format: "fittrack-workout-plans", version: 2, exportedAt: now.toISOString() });
    expect(file.plans[0]?.exercises).toEqual([
      { id: `${bench}-entry`, exerciseId: bench, sets: 3, reps: 10, weightKg: 20, restSeconds: 90 },
      { id: "plank-entry", exerciseId: "plank", sets: 3, durationSeconds: 30, weightKg: 0, restSeconds: 60 },
      {
        id: "camminata-tapis-roulant-entry",
        exerciseId: "camminata-tapis-roulant",
        sets: 1,
        durationSeconds: 1200,
        restSeconds: 0,
      },
    ]);
  });

  it("il backup contiene tutto tranne la data dell'ultimo backup", () => {
    const backup = createBackup(sampleData(), now);
    expect(backup).toMatchObject({ format: "fittrack-backup", version: 2, exportedAt: now.toISOString() });
    expect(backup.preferences).toEqual({ weeklyGoal: 4, restDays: [0] });
    expect(backup.sessions).toHaveLength(1);
    expect(backup.activeSession?.status).toBe("running");
  });

  it("backup e reimportazione restituiscono gli stessi dati", () => {
    const data = sampleData();
    const payload = parseImportText(toJsonText(createBackup(data, now)));
    const { lastBackupAt: _lastBackupAt, ...preferences } = data.preferences;
    expect(payload).toEqual({
      kind: "backup",
      plans: data.plans,
      sessions: data.sessions,
      activeSession: data.activeSession,
      bodyWeight: data.bodyWeight,
      creatine: data.creatine,
      preferences,
      converted: 0,
    });
  });

  it("dà al backup un nome con la data", () => {
    expect(backupFileName(now)).toBe("fittrack-backup-2026-12-13.json");
  });
});

describe("catalogo per l'AI", () => {
  const catalog = createCatalogExport(now);

  it("contiene i 35 esercizi con il tipo di misura e il carico iniziale", () => {
    expect(catalog).toMatchObject({ format: "fittrack-exercise-catalog", version: 2 });
    expect(catalog.exercises).toHaveLength(35);
    const byId = new Map(catalog.exercises.map((exercise) => [exercise.id, exercise]));
    expect(byId.get("plank")).toMatchObject({ measure: "time", suggestedStartingWeightKg: 0 });
    expect(byId.get("rematore-bilanciere")).toMatchObject({ measure: "reps", suggestedStartingWeightKg: 10 });
    expect(byId.get("camminata-tapis-roulant")?.measure).toBe("cardio");
    expect(byId.get("camminata-tapis-roulant")).not.toHaveProperty("suggestedStartingWeightKg");
    expect(byId.get("plank")).not.toHaveProperty("images");
  });

  it("spiega campi, limiti e categorie", () => {
    const guide = catalog.planImportGuide;
    expect(guide.aiPrompt).toContain('"fittrack-workout-plans"');
    expect(guide.fields.exercise.durationSeconds).toContain("da 60 a 10800");
    expect(guide.availableCategories).toContainEqual({ id: "core", name: "Addome" });
    expect(guide.availableCategories).toHaveLength(9);
  });

  it("l'esempio si importa così com'è, con tutti e tre i tipi di misura", () => {
    const payload = parseImportText(toJsonText(catalog.planImportGuide.example));
    expect(payload.kind).toBe("plans");
    expect(payload.plans[0]?.exercises.map((entry) => entry.measure)).toEqual(["reps", "time", "cardio"]);
  });
});

describe("importazione", () => {
  it("legge un file di schede v2, ricavando il tipo di misura dal catalogo", () => {
    const payload = parseImportText(toJsonText(createPlansFile([plan], now)));
    expect(payload).toMatchObject({ kind: "plans", plans: [plan], sessions: [], converted: 0 });
  });

  it("legge un file di schede v1 convertendo plank e tapis roulant", () => {
    const payload = parseImportData({
      format: "fittrack-workout-plans",
      version: 1,
      plans: [
        {
          id: "v1",
          name: "Vecchia",
          description: "",
          iconId: "core",
          exercises: [
            { id: "a", exerciseId: "plank", sets: 3, reps: 40, weightKg: 0, restSeconds: 60 },
            { id: "b", exerciseId: "camminata-tapis-roulant", sets: 1, reps: 15, weightKg: 0, restSeconds: 0 },
          ],
        },
      ],
    });
    expect(payload.converted).toBe(2);
    expect(payload.plans[0]).toMatchObject({
      category: "core",
      exercises: [
        { measure: "time", durationSeconds: 40 },
        { measure: "cardio", durationSeconds: 900 },
      ],
    });
  });

  it("legge un backup v1 ignorando i check-in di recupero", () => {
    const payload = parseImportData({
      format: "fittrack-backup",
      version: 1,
      plans: [],
      sessions: { version: 1, activeSession: null, history: [] },
      bodyWeight: { version: 1, entries: [{ id: "w", measuredAt: "2026-12-01T07:00:00+01:00", weightKg: 80 }] },
      recovery: { version: 1, entries: [{ qualsiasi: "cosa" }] },
      creatine: { version: 1, dates: ["2026-12-02", "2026-12-01"] },
    });
    expect(payload).toMatchObject({
      kind: "backup",
      bodyWeight: [{ id: "w", weightKg: 80 }],
      creatine: ["2026-12-01", "2026-12-02"],
      preferences: {},
    });
  });

  it("spiega perché un file non si può importare", () => {
    expect(() => parseImportText("{ non è json")).toThrow("Il file non è un JSON valido");
    expect(() => parseImportData({ format: "altro", version: 1 })).toThrow("Formato non riconosciuto");
    expect(() => parseImportData([])).toThrow("Formato non riconosciuto");
    expect(() => parseImportData({ format: "fittrack-backup", version: 3 })).toThrow("versione più recente");
    expect(() => parseImportData({ format: "fittrack-exercise-catalog", version: 2 })).toThrow(
      "Questo è il catalogo degli esercizi",
    );
    const unknownExercise = {
      format: "fittrack-workout-plans",
      version: 2,
      plans: [
        {
          id: "x",
          name: "Prova",
          description: "",
          exercises: [{ id: "a", exerciseId: "panca-volante", sets: 3, reps: 10, weightKg: 0, restSeconds: 60 }],
        },
      ],
    };
    expect(() => parseImportData(unknownExercise)).toThrow(ImportError);
    expect(() => parseImportData(unknownExercise)).toThrow(
      "Scheda «Prova», esercizio 1: l'esercizio «panca-volante» non esiste nel catalogo.",
    );
  });

  it("rifiuta un esercizio a durata scritto a ripetizioni nel formato v2", () => {
    const wrong = {
      format: "fittrack-workout-plans",
      version: 2,
      plans: [
        {
          id: "x",
          name: "Prova",
          exercises: [{ id: "a", exerciseId: "plank", sets: 3, reps: 30, weightKg: 0, restSeconds: 60 }],
        },
      ],
    };
    expect(() => parseImportData(wrong)).toThrow(
      "Scheda «Prova», esercizio 1 (Plank sugli avambracci): durata in secondi non valida, deve essere un numero intero tra 5 e 3600.",
    );
  });

  it("accetta un file con il BOM iniziale", () => {
    const text = `﻿${toJsonText(createPlansFile([plan], now))}`;
    expect(parseImportText(text).plans).toHaveLength(1);
  });

  it("un backup v2 vuoto è valido", () => {
    expect(parseImportText(toJsonText(createBackup(emptyAppData(), now)))).toMatchObject({
      kind: "backup",
      plans: [],
      sessions: [],
      activeSession: null,
    });
  });
});
