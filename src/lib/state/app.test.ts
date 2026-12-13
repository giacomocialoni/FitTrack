import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { makePlan, repsEntry } from "../../../tests/builders";
import { fakeStorage, v1Entry, v1Plan } from "../../../tests/v1-builders";
import { openDatabase } from "../data/database";
import { parseImportData } from "../data/formats";
import { v1StorageKeys } from "../data/migration";
import { createSessionFromPlan } from "../domain/plans";
import { toaster } from "../ui/toast.svelte";
import { AppState } from "./app.svelte";

function freshApp(entries: Record<string, string> = {}) {
  const name = `app-${crypto.randomUUID()}`;
  const storage = fakeStorage(entries);
  return { name, app: new AppState({ databaseName: name, storage: () => storage.reader }) };
}

describe("avvio dell'app", () => {
  it("senza dati parte vuota, con le preferenze predefinite", async () => {
    const { app } = freshApp();
    expect(app.status.kind).toBe("loading");
    await app.start();
    expect(app.status.kind).toBe("ready");
    expect(app.migrationNotice).toBeNull();
    expect(app.data.plans).toEqual([]);
    expect(app.preferences).toMatchObject({ appearance: "dark", weeklyGoal: 3, restAlert: true });
  });

  it("migra i dati della v1 e lo segnala una volta sola", async () => {
    const entries = {
      [v1StorageKeys.plans]: JSON.stringify([v1Plan([v1Entry("panca-piana-bilanciere")])]),
      [v1StorageKeys.colorMode]: "light",
    };
    const first = freshApp(entries);
    await first.app.start();
    expect(first.app.status.kind).toBe("ready");
    expect(first.app.data.plans).toHaveLength(1);
    expect(first.app.preferences.appearance).toBe("light");
    expect(first.app.migrationNotice).toMatchObject({ kind: "done", counts: { plans: 1 } });
    first.app.closeDatabase();

    const again = new AppState({ databaseName: first.name, storage: () => fakeStorage(entries).reader });
    await again.start();
    expect(again.migrationNotice).toBeNull();
    expect(again.data.plans).toHaveLength(1);
    again.closeDatabase();
  });

  it("non tocca dati salvati illeggibili", async () => {
    const { name, app } = freshApp();
    const db = await openDatabase(name);
    await db.put("kv", [{ id: 1, name: 42 }], "plans");
    db.close();

    await app.start();
    expect(app.status.kind).toBe("unreadable");
    const raw = await app.exportRaw();
    expect(raw.plans).toEqual([{ id: 1, name: 42 }]);
    app.closeDatabase();
  });
});

describe("salvataggi", () => {
  it("l'aspetto scelto resta dopo un nuovo avvio", async () => {
    const { name, app } = freshApp();
    await app.start();
    expect(await app.setAppearance("system")).toBe(true);
    expect(app.preferences.appearance).toBe("system");
    app.closeDatabase();

    const reopened = new AppState({ databaseName: name, storage: () => null });
    await reopened.start();
    expect(reopened.preferences.appearance).toBe("system");
    reopened.closeDatabase();
  });

  it("salva e toglie l'allenamento in corso", async () => {
    const { name, app } = freshApp();
    await app.start();
    const session = createSessionFromPlan(makePlan("p", [repsEntry("plank", 3, 10, 0)]), Date.now());
    expect(await app.setActiveSession(session)).toBe(true);
    app.closeDatabase();

    const reopened = new AppState({ databaseName: name, storage: () => null });
    await reopened.start();
    expect(reopened.data.activeSession?.id).toBe(session.id);
    expect(await reopened.setActiveSession(null)).toBe(true);
    expect(reopened.data.activeSession).toBeNull();
    reopened.closeDatabase();
  });

  it("creatina, peso e preferenze restano dopo un nuovo avvio", async () => {
    const { name, app } = freshApp();
    await app.start();
    const later = { id: "dopo", measuredAt: "2026-12-10T07:53:00+01:00", weightKg: 78.1 };
    const earlier = { id: "prima", measuredAt: "2026-12-07T07:35:00+01:00", weightKg: 77.8 };
    expect(await app.setCreatine(["2026-12-12", "2026-12-13"])).toBe(true);
    expect(await app.saveBodyWeight(later)).toBe(true);
    expect(await app.saveBodyWeight(earlier)).toBe(true);
    expect(await app.updatePreferences({ weeklyGoal: 4, restDays: [0, 6] })).toBe(true);
    expect(await app.setAppearance("light")).toBe(true);
    expect(app.data.bodyWeight.map((entry) => entry.id)).toEqual(["prima", "dopo"]);
    app.closeDatabase();

    const reopened = new AppState({ databaseName: name, storage: () => null });
    await reopened.start();
    expect(reopened.data.creatine).toEqual(["2026-12-12", "2026-12-13"]);
    expect(reopened.data.bodyWeight).toEqual([earlier, later]);
    expect(reopened.preferences).toMatchObject({ weeklyGoal: 4, restDays: [0, 6], appearance: "light" });

    expect(await reopened.saveBodyWeight({ ...earlier, weightKg: 77.9 })).toBe(true);
    expect(await reopened.removeBodyWeight("dopo")).toBe(true);
    expect(reopened.data.bodyWeight).toEqual([{ ...earlier, weightKg: 77.9 }]);
    reopened.closeDatabase();

    const again = new AppState({ databaseName: name, storage: () => null });
    await again.start();
    expect(again.data.bodyWeight).toEqual([{ ...earlier, weightKg: 77.9 }]);
    again.closeDatabase();
  });

  it("se un salvataggio non riesce, i dati tornano a quelli salvati", async () => {
    const { app } = freshApp();
    await app.start();
    await app.setCreatine(["2026-12-12"]);
    expect(await app.setCreatine(["2026-12-12", "non è un giorno"])).toBe(false);
    expect(app.data.creatine).toEqual(["2026-12-12"]);
    expect(toaster.items.at(-1)).toMatchObject({ tone: "danger" });
    expect(await app.updatePreferences({ weeklyGoal: 9 })).toBe(false);
    expect(app.preferences.weeklyGoal).toBe(3);
    app.closeDatabase();
  });

  it("importa un file e aggiorna i dati", async () => {
    const { app } = freshApp();
    await app.start();
    const payload = parseImportData({
      format: "fittrack-workout-plans",
      version: 2,
      plans: [
        {
          id: "spinta",
          name: "Spinta",
          category: "chest",
          exercises: [{ id: "spinta-1", exerciseId: "plank", sets: 3, durationSeconds: 30, restSeconds: 60 }],
        },
      ],
    });
    const summary = await app.importPayload(payload);
    expect(summary?.plans).toBe(1);
    expect(app.data.plans.map((plan) => plan.name)).toEqual(["Spinta"]);
    app.closeDatabase();
  });
});
