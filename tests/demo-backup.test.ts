/**
 * Il backup demo della v1 (un anno di allenamenti) deve importarsi senza errori,
 * e la migrazione dalle chiavi della v1 deve dare lo stesso risultato (specifica §8.5).
 */
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { type Database, openDatabase } from "../src/lib/data/database";
import { createBackup, parseImportText, toJsonText } from "../src/lib/data/formats";
import { migrateFromV1, v1StorageKeys } from "../src/lib/data/migration";
import { applyImport, loadAll } from "../src/lib/data/repository";
import demoText from "./fixtures/fitbro-demo-year.json?raw";
import { fakeStorage } from "./v1-builders";

interface DemoBackup {
  plans: unknown[];
  sessions: { history: { id: string; status: string; completionPercent: number }[] };
  bodyWeight: { entries: unknown[] };
  creatine: { dates: string[] };
  recovery: unknown;
}

const demo = JSON.parse(demoText) as DemoBackup;
const counts = { plans: 6, sessions: 151, bodyWeight: 138, creatine: 268 };

const databases: Database[] = [];

async function freshDatabase(): Promise<Database> {
  const db = await openDatabase(`demo-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
}

afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});

describe("backup demo della v1", () => {
  it("si importa senza errori e i conteggi coincidono", async () => {
    const payload = parseImportText(demoText);
    expect(payload).toMatchObject({ kind: "backup", activeSession: null, preferences: {}, converted: 0 });
    expect(payload.plans).toHaveLength(counts.plans);
    expect(payload.sessions).toHaveLength(counts.sessions);
    expect(payload.bodyWeight).toHaveLength(counts.bodyWeight);
    expect(payload.creatine).toHaveLength(counts.creatine);

    const db = await freshDatabase();
    const result = await applyImport(db, payload);
    expect(result.summary).toEqual({
      ...counts,
      activeSession: false,
      activeSessionKept: false,
      preferences: 0,
      converted: 0,
    });
    const data = await loadAll(db);
    expect(data.sessions.filter((session) => session.status === "completed")).toHaveLength(123);
    expect(data.sessions.filter((session) => session.status === "partial")).toHaveLength(28);
    expect(new Set(data.plans.map((plan) => plan.category))).toEqual(
      new Set(["full-body", "core", "chest", "back", "legs", "arms"]),
    );
  });

  it("mantiene le percentuali di completamento salvate", () => {
    const expected = new Map(demo.sessions.history.map((session) => [session.id, session.completionPercent]));
    const { sessions } = parseImportText(demoText);
    for (const session of sessions) {
      expect(session.completionPercent).toBe(expected.get(session.id));
    }
  });

  it("una seconda importazione non aggiunge nulla", async () => {
    const db = await freshDatabase();
    await applyImport(db, parseImportText(demoText));
    const again = await applyImport(db, parseImportText(demoText));
    expect(again.summary).toMatchObject({ plans: 0, sessions: 0, bodyWeight: 0, creatine: 0 });
  });

  it("la migrazione dalle chiavi della v1 dà lo stesso risultato dell'importazione", async () => {
    const imported = await freshDatabase();
    await applyImport(imported, parseImportText(demoText));

    const storage = fakeStorage({
      [v1StorageKeys.plans]: JSON.stringify(demo.plans),
      [v1StorageKeys.sessions]: JSON.stringify(demo.sessions),
      [v1StorageKeys.bodyWeight]: JSON.stringify(demo.bodyWeight),
      [v1StorageKeys.creatine]: JSON.stringify(demo.creatine),
      "fittrack.recoveryCheckins": JSON.stringify(demo.recovery),
    });
    const migrated = await freshDatabase();
    const outcome = await migrateFromV1(migrated, storage.reader);
    expect(outcome).toMatchObject({ kind: "done", counts: { ...counts, activeSession: false } });
    expect(await loadAll(migrated)).toEqual(await loadAll(imported));
  });

  it("il backup v2 esportato si reimporta identico", async () => {
    const source = await freshDatabase();
    await applyImport(source, parseImportText(demoText));
    const data = await loadAll(source);

    const target = await freshDatabase();
    await applyImport(target, parseImportText(toJsonText(createBackup(data))));
    expect(await loadAll(target)).toEqual(data);
  });
});
