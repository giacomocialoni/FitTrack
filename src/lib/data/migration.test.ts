import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makePlan, repsEntry } from "../../../tests/builders";
import { fakeStorage, v1Entry, v1Exercise, v1Plan, v1Session, v1Set } from "../../../tests/v1-builders";
import { createSessionFromPlan } from "../domain/plans";
import { emptyAppData } from "../domain/types";
import { type Database, openDatabase } from "./database";
import { MigrationError, fingerprint, migrateFromV1, v1StorageKeys } from "./migration";
import { UnreadableDataError, loadAll, readMigrationRecord, saveActiveSession, savePlans } from "./repository";

const bench = "distensioni-manubri-panca-piana";
const now = new Date("2026-12-13T10:00:00+01:00");

let db: Database;

beforeEach(async () => {
  db = await openDatabase(`test-${crypto.randomUUID()}`);
});

afterEach(() => {
  db.close();
});

const benchSets = [v1Set(1, 10, 20), v1Set(2, 10, 20)];
const history = [
  v1Session("s1", [v1Exercise(bench, "Distensioni", 10, benchSets)], { completionPercent: 100 }),
  v1Session("s2", [v1Exercise("plank", "Plank", 30, [v1Set(1, 40, 0)])], {
    startedAt: "2026-11-03T18:00:00+01:00",
    completionPercent: 100,
  }),
];

function v1Keys(overrides: Record<string, string> = {}) {
  return {
    [v1StorageKeys.plans]: JSON.stringify([v1Plan([v1Entry(bench), v1Entry("plank", { id: "p2", reps: 45 })])]),
    [v1StorageKeys.sessions]: JSON.stringify({ version: 1, activeSession: null, history }),
    [v1StorageKeys.bodyWeight]: JSON.stringify({
      version: 1,
      entries: [{ id: "w1", measuredAt: "2026-11-01T07:00:00+01:00", weightKg: 77.2 }],
    }),
    [v1StorageKeys.creatine]: JSON.stringify({ version: 1, dates: ["2026-11-01", "2026-11-02"] }),
    [v1StorageKeys.weeklyGoal]: "4",
    [v1StorageKeys.restDays]: JSON.stringify({ version: 1, days: [0, 3] }),
    [v1StorageKeys.restAlert]: "false",
    [v1StorageKeys.colorMode]: "system",
    "fittrack.recoveryCheckins": JSON.stringify({ version: 1, entries: [{ date: "2026-11-01" }] }),
    "fittrack.accentTheme": "lime",
    ...overrides,
  };
}

describe("migrazione dalla v1", () => {
  it("non fa nulla senza dati della v1", async () => {
    expect(await migrateFromV1(db, fakeStorage({}).reader, now)).toEqual({ kind: "none" });
    expect(await migrateFromV1(db, null, now)).toEqual({ kind: "none" });
    expect(await readMigrationRecord(db)).toBeUndefined();
  });

  it("converte tutto senza toccare gli originali", async () => {
    const storage = fakeStorage(v1Keys());
    const before = new Map(storage.values);
    const outcome = await migrateFromV1(db, storage.reader, now);

    expect(outcome).toEqual({
      kind: "done",
      counts: { plans: 1, sessions: 2, bodyWeight: 1, creatine: 2, activeSession: false },
      summary: {
        plans: 1,
        sessions: 2,
        bodyWeight: 1,
        creatine: 2,
        activeSession: false,
        activeSessionKept: false,
        preferences: 4,
        converted: 2,
      },
    });
    expect(storage.values).toEqual(before);

    const data = await loadAll(db);
    expect(data.plans[0]?.exercises.map((entry) => entry.measure)).toEqual(["reps", "time"]);
    expect(data.sessions.map((session) => session.id)).toEqual(["s1", "s2"]);
    expect(data.sessions[1]?.exercises[0]).toMatchObject({ measure: "time", sets: [{ durationSeconds: 40 }] });
    expect(data.preferences).toEqual({ appearance: "system", weeklyGoal: 4, restDays: [0, 3], restAlert: false });
    expect(await readMigrationRecord(db)).toMatchObject({
      migratedAt: now.toISOString(),
      counts: { plans: 1, sessions: 2 },
    });
  });

  it("migra l'allenamento in corso", async () => {
    const active = v1Session("live", [v1Exercise(bench, "Distensioni", 10, benchSets)], {
      status: "paused",
      endedAt: null,
      pausedAt: "2026-12-13T09:30:00+01:00",
      restTimer: { durationSeconds: 90, endsAt: null, remainingSeconds: 40, completed: false },
    });
    const storage = fakeStorage(
      v1Keys({ [v1StorageKeys.sessions]: JSON.stringify({ version: 1, activeSession: active, history: [] }) }),
    );
    const outcome = await migrateFromV1(db, storage.reader, now);
    expect(outcome).toMatchObject({ kind: "done", summary: { activeSession: true } });
    expect((await loadAll(db)).activeSession).toMatchObject({ id: "live", status: "paused", completionPercent: null });
  });

  it("al secondo avvio non ripete il lavoro", async () => {
    const storage = fakeStorage(v1Keys());
    await migrateFromV1(db, storage.reader, now);
    const data = await loadAll(db);
    expect(await migrateFromV1(db, storage.reader, now)).toEqual({ kind: "unchanged" });
    expect(await loadAll(db)).toEqual(data);
  });

  it("se la v1 cambia aggiunge solo i nuovi elementi, senza far ricomparire quelli eliminati", async () => {
    const storage = fakeStorage(v1Keys());
    await migrateFromV1(db, storage.reader, now);
    await savePlans(db, []);

    const newer = v1Session("s3", [v1Exercise(bench, "Distensioni", 10, benchSets)], {
      startedAt: "2026-11-05T18:00:00+01:00",
      completionPercent: 100,
    });
    storage.values.set(
      v1StorageKeys.sessions,
      JSON.stringify({ version: 1, activeSession: null, history: [...history, newer] }),
    );
    const outcome = await migrateFromV1(db, storage.reader, now);
    expect(outcome).toMatchObject({ kind: "done", summary: { plans: 0, sessions: 1 } });
    const data = await loadAll(db);
    expect(data.plans).toEqual([]);
    expect(data.sessions.map((session) => session.id)).toEqual(["s1", "s2", "s3"]);
  });

  it("ignora le preferenze illeggibili, come faceva la v1", async () => {
    const storage = fakeStorage(
      v1Keys({
        [v1StorageKeys.weeklyGoal]: "tanti",
        [v1StorageKeys.restDays]: "{rotto",
        [v1StorageKeys.restAlert]: "forse",
        [v1StorageKeys.colorMode]: "viola",
      }),
    );
    expect(await migrateFromV1(db, storage.reader, now)).toMatchObject({ kind: "done", summary: { preferences: 0 } });
    expect((await loadAll(db)).preferences).toEqual({});
  });

  it("con dati della v1 illeggibili non scrive nulla e lo spiega", async () => {
    const storage = fakeStorage(v1Keys({ [v1StorageKeys.plans]: "[{rotto" }));
    const outcome = await migrateFromV1(db, storage.reader, now);
    expect(outcome.kind).toBe("failed");
    if (outcome.kind === "failed") {
      expect(outcome.error).toBeInstanceOf(MigrationError);
      expect(outcome.error.message).toBe(
        "Non riesco a recuperare i dati della versione precedente, che restano intatti. Schede: i dati salvati non sono leggibili.",
      );
    }
    expect(await loadAll(db)).toEqual(emptyAppData());
    expect(await readMigrationRecord(db)).toBeUndefined();
  });

  it("non tocca un archivio illeggibile", async () => {
    await db.put("kv", "rotto", "creatine");
    const outcome = await migrateFromV1(db, fakeStorage(v1Keys()).reader, now);
    expect(outcome.kind).toBe("failed");
    if (outcome.kind === "failed") {
      expect(outcome.error).toBeInstanceOf(UnreadableDataError);
    }
    expect(await db.get("kv", "creatine")).toBe("rotto");
    expect(await readMigrationRecord(db)).toBeUndefined();
  });

  it("se i conti non tornano annulla tutto", async () => {
    // Un allenamento in corso nella v2 con lo stesso id di una sessione della v1:
    // l'unione la scarterebbe, quindi il controllo finale blocca la migrazione.
    const plan = makePlan("p", [repsEntry(bench, 1, 10, 0)]);
    const active = createSessionFromPlan(plan, Date.parse("2026-12-13T09:00:00+01:00"), () => "s1");
    await saveActiveSession(db, active);
    const outcome = await migrateFromV1(db, fakeStorage(v1Keys()).reader, now);
    expect(outcome.kind).toBe("failed");
    if (outcome.kind === "failed") {
      expect(outcome.error.message).toContain("Storico: dopo la conversione manca un elemento.");
    }
    const data = await loadAll(db);
    expect(data.plans).toEqual([]);
    expect(data.sessions).toEqual([]);
    expect(await readMigrationRecord(db)).toBeUndefined();
  });
});

describe("impronta dei dati", () => {
  it("cambia quando cambia un valore e distingue una chiave assente da una vuota", () => {
    expect(fingerprint(["a", null])).toBe(fingerprint(["a", null]));
    expect(fingerprint(["a", null])).not.toBe(fingerprint(["a", ""]));
    expect(fingerprint(["ab", "c"])).not.toBe(fingerprint(["a", "bc"]));
    expect(fingerprint(['{"x":1}'])).not.toBe(fingerprint(['{"x":2}']));
  });
});
