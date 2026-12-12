import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry, timeEntry } from "../../../tests/builders";
import { createSessionFromPlan } from "../domain/plans";
import { emptyAppData } from "../domain/types";
import { ValidationError } from "../domain/validation";
import { type Database, openDatabase, requestPersistentStorage } from "./database";
import type { ImportPayload } from "./merge";
import {
  UnreadableDataError,
  applyImport,
  concludeSession,
  deleteBodyWeightEntry,
  deleteSession,
  dumpRaw,
  loadAll,
  saveActiveSession,
  saveBodyWeightEntry,
  saveCreatine,
  savePlans,
  savePreferences,
  saveSession,
} from "./repository";

const bench = "distensioni-manubri-panca-piana";
const plan = makePlan("p", [repsEntry(bench, 3, 10, 20), timeEntry("plank", 2, 30)], "Full body");

let db: Database;

beforeEach(async () => {
  db = await openDatabase(`test-${crypto.randomUUID()}`);
});

afterEach(() => {
  db.close();
});

function payload(overrides: Partial<ImportPayload> = {}): ImportPayload {
  return {
    kind: "backup",
    plans: [],
    sessions: [],
    activeSession: null,
    bodyWeight: [],
    creatine: [],
    preferences: {},
    converted: 0,
    ...overrides,
  };
}

describe("archivio", () => {
  it("parte vuoto", async () => {
    expect(await loadAll(db)).toEqual(emptyAppData());
  });

  it("salva le schede nell'ordine dato", async () => {
    const second = makePlan("q", [repsEntry(bench, 2, 8, 10)], "Seconda");
    await savePlans(db, [second, plan]);
    expect((await loadAll(db)).plans.map((item) => item.id)).toEqual(["q", "p"]);
  });

  it("conclude un allenamento spostandolo nello storico in un'unica operazione", async () => {
    const active = createSessionFromPlan(plan, Date.parse("2026-12-12T18:00:00+01:00"), () => crypto.randomUUID());
    await saveActiveSession(db, active);
    expect((await loadAll(db)).activeSession).toEqual(active);

    const concluded = { ...active, status: "completed" as const, completionPercent: 0, runningSince: null };
    await concludeSession(db, concluded);
    const data = await loadAll(db);
    expect(data.activeSession).toBeNull();
    expect(data.sessions).toEqual([concluded]);
  });

  it("aggiorna ed elimina le sessioni dello storico, tenendole in ordine di data", async () => {
    const later = concludedSession(plan, "2026-12-05T18:00:00+01:00", { id: "later" });
    const earlier = concludedSession(plan, "2026-12-01T18:00:00Z", { id: "earlier" });
    await concludeSession(db, later);
    await concludeSession(db, earlier);
    expect((await loadAll(db)).sessions.map((session) => session.id)).toEqual(["earlier", "later"]);

    await saveSession(db, { ...later, note: "Ottima" });
    expect((await loadAll(db)).sessions[1]?.note).toBe("Ottima");

    await deleteSession(db, "earlier");
    expect((await loadAll(db)).sessions.map((session) => session.id)).toEqual(["later"]);
  });

  it("gestisce peso corporeo, creatina e preferenze", async () => {
    await saveBodyWeightEntry(db, { id: "w2", measuredAt: "2026-12-02T07:00:00+01:00", weightKg: 76.2 });
    await saveBodyWeightEntry(db, { id: "w1", measuredAt: "2026-12-01T07:00:00+01:00", weightKg: 76.5 });
    await saveCreatine(db, ["2026-12-02", "2026-12-01"]);
    await savePreferences(db, { weeklyGoal: 4 });
    let data = await loadAll(db);
    expect(data.bodyWeight.map((entry) => entry.id)).toEqual(["w1", "w2"]);
    expect(data.creatine).toEqual(["2026-12-01", "2026-12-02"]);
    expect(data.preferences).toEqual({ weeklyGoal: 4 });

    await deleteBodyWeightEntry(db, "w1");
    data = await loadAll(db);
    expect(data.bodyWeight.map((entry) => entry.id)).toEqual(["w2"]);
  });

  it("rifiuta dati non validi prima di scrivere", async () => {
    await savePlans(db, [plan]);
    const broken = { ...plan, name: "" };
    await expect(savePlans(db, [broken])).rejects.toThrow(ValidationError);
    await expect(concludeSession(db, createSessionFromPlan(plan, Date.now()))).rejects.toThrow("non è ancora conclusa");
    expect((await loadAll(db)).plans).toEqual([plan]);
  });

  it("non sovrascrive dati illeggibili e permette di esportarli così come sono", async () => {
    await db.put("kv", [{ id: "p", name: "senza esercizi" }], "plans");
    await expect(loadAll(db)).rejects.toThrow(UnreadableDataError);
    await expect(applyImport(db, payload({ plans: [plan] }))).rejects.toThrow(UnreadableDataError);
    const raw = await dumpRaw(db);
    expect(raw.plans).toEqual([{ id: "p", name: "senza esercizi" }]);
    expect(raw.format).toBe("fittrack-raw-dump");
  });
});

describe("applyImport", () => {
  it("unisce i dati e restituisce il riepilogo", async () => {
    await savePlans(db, [plan]);
    const other = makePlan("q", [repsEntry(bench, 2, 8, 10)], "Seconda");
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00", { id: "s1" });
    const result = await applyImport(
      db,
      payload({
        plans: [plan, other],
        sessions: [session],
        bodyWeight: [{ id: "w", measuredAt: "2026-12-01T07:00:00+01:00", weightKg: 76 }],
        creatine: ["2026-12-01"],
        preferences: { weeklyGoal: 2 },
      }),
    );
    expect(result.summary).toMatchObject({ plans: 1, sessions: 1, bodyWeight: 1, creatine: 1, preferences: 1 });
    expect(await loadAll(db)).toEqual(result.data);
  });

  it("se il controllo finale fallisce non scrive nulla", async () => {
    await savePlans(db, [plan]);
    const other = makePlan("q", [repsEntry(bench, 2, 8, 10)], "Seconda");
    await expect(
      applyImport(db, payload({ plans: [other], creatine: ["2026-12-01"] }), {
        verify: () => {
          throw new Error("conteggi diversi");
        },
      }),
    ).rejects.toThrow("Salvataggio non riuscito");
    const data = await loadAll(db);
    expect(data.plans).toEqual([plan]);
    expect(data.creatine).toEqual([]);
  });
});

describe("errori dell'archivio", () => {
  it("una connessione chiusa dà un messaggio chiaro, in lettura e in scrittura", async () => {
    db.close();
    await expect(loadAll(db)).rejects.toThrow("Non riesco a leggere i dati salvati sul dispositivo.");
    await expect(savePlans(db, [plan])).rejects.toThrow("Salvataggio non riuscito: i dati precedenti sono intatti.");
  });
});

describe("requestPersistentStorage", () => {
  it("restituisce falso dove l'API non esiste", async () => {
    expect(await requestPersistentStorage()).toBe(false);
  });
});
