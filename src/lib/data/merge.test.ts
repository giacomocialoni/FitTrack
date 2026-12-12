import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry } from "../../../tests/builders";
import { createSessionFromPlan } from "../domain/plans";
import { type AppData, emptyAppData } from "../domain/types";
import { type ImportPayload, isEmptySummary, mergeImport } from "./merge";

const bench = "distensioni-manubri-panca-piana";
const planA = makePlan("a", [repsEntry(bench, 3, 10, 20)], "A");
const planB = makePlan("b", [repsEntry(bench, 3, 10, 20)], "B");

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

describe("mergeImport (§8.4)", () => {
  it("aggiunge per id e lascia la precedenza ai dati presenti", () => {
    const current: AppData = { ...emptyAppData(), plans: [planA] };
    const changedA = { ...planA, name: "A modificata" };
    const result = mergeImport(current, payload({ plans: [changedA, planB] }));
    expect(result.data.plans.map((plan) => plan.name)).toEqual(["A", "B"]);
    expect(result.summary.plans).toBe(1);
    expect(result.added.plans).toEqual([planB]);
  });

  it("ordina lo storico per data e non duplica le sessioni", () => {
    const older = concludedSession(planA, "2026-11-01T18:00:00+01:00", { id: "older" });
    const newer = concludedSession(planA, "2026-11-20T18:00:00+01:00", { id: "newer" });
    const current: AppData = { ...emptyAppData(), sessions: [newer] };
    const result = mergeImport(current, payload({ sessions: [newer, older] }));
    expect(result.data.sessions.map((session) => session.id)).toEqual(["older", "newer"]);
    expect(result.summary.sessions).toBe(1);
  });

  it("unisce peso per id e creatina per data", () => {
    const current: AppData = {
      ...emptyAppData(),
      bodyWeight: [{ id: "w1", measuredAt: "2026-12-02T07:00:00+01:00", weightKg: 76 }],
      creatine: ["2026-12-02"],
    };
    const result = mergeImport(
      current,
      payload({
        bodyWeight: [
          { id: "w1", measuredAt: "2026-12-02T07:00:00+01:00", weightKg: 99 },
          { id: "w0", measuredAt: "2026-12-01T07:00:00+01:00", weightKg: 76.5 },
        ],
        creatine: ["2026-12-01", "2026-12-02"],
      }),
    );
    expect(result.data.bodyWeight).toEqual([
      { id: "w0", measuredAt: "2026-12-01T07:00:00+01:00", weightKg: 76.5 },
      { id: "w1", measuredAt: "2026-12-02T07:00:00+01:00", weightKg: 76 },
    ]);
    expect(result.data.creatine).toEqual(["2026-12-01", "2026-12-02"]);
    expect(result.summary).toMatchObject({ bodyWeight: 1, creatine: 1 });
  });

  it("importa solo le preferenze non ancora impostate, mai la data dell'ultimo backup", () => {
    const current: AppData = { ...emptyAppData(), preferences: { weeklyGoal: 4 } };
    const result = mergeImport(
      current,
      payload({
        preferences: { weeklyGoal: 2, restDays: [0], appearance: "light", lastBackupAt: "2026-12-01T10:00:00Z" },
      }),
    );
    expect(result.data.preferences).toEqual({ weeklyGoal: 4, restDays: [0], appearance: "light" });
    expect(result.summary.preferences).toBe(2);
  });

  it("importa l'allenamento in corso solo se non ce n'è già uno", () => {
    const incoming = createSessionFromPlan(planA, Date.parse("2026-12-12T18:00:00+01:00"), () => "incoming");
    const imported = mergeImport(emptyAppData(), payload({ activeSession: incoming }));
    expect(imported.data.activeSession?.id).toBe("incoming");
    expect(imported.summary).toMatchObject({ activeSession: true, activeSessionKept: false });

    const existing = createSessionFromPlan(planB, Date.parse("2026-12-12T17:00:00+01:00"), () => "existing");
    const kept = mergeImport({ ...emptyAppData(), activeSession: existing }, payload({ activeSession: incoming }));
    expect(kept.data.activeSession?.id).toBe("existing");
    expect(kept.summary).toMatchObject({ activeSession: false, activeSessionKept: true });
    expect(isEmptySummary(kept.summary)).toBe(true);

    const same = mergeImport({ ...emptyAppData(), activeSession: incoming }, payload({ activeSession: incoming }));
    expect(same.summary).toMatchObject({ activeSession: false, activeSessionKept: false });
  });

  it("riconosce un'importazione che non aggiunge nulla", () => {
    const current: AppData = { ...emptyAppData(), plans: [planA] };
    expect(isEmptySummary(mergeImport(current, payload({ plans: [planA] })).summary)).toBe(true);
  });
});
