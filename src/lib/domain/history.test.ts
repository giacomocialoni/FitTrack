import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry } from "../../../tests/builders";
import { groupByMonth, historyCounts, historyList, historyTotals } from "./history";
import type { Session } from "./types";

const plan = makePlan("p", [repsEntry("curl-manubri", 3, 10, 12)]);
const completedDecember = concludedSession(plan, "2026-12-08T18:00:00+01:00", { id: "c-dec" });
const partialDecember = concludedSession(plan, "2026-12-09T18:00:00+01:00", {
  id: "p-dec",
  status: "partial",
  edit: (exercises) => {
    for (const set of exercises[0]?.sets.slice(1) ?? []) {
      set.completedAt = null;
    }
  },
});
const completedNovember = concludedSession(plan, "2026-11-30T18:00:00+01:00", { id: "c-nov" });
const running: Session = { ...completedDecember, id: "running", status: "running" };
const sessions = [completedNovember, running, completedDecember, partialDecember];

describe("storico (§6.3)", () => {
  it("mostra solo le sessioni concluse, dalla più recente, secondo il filtro", () => {
    expect(historyList(sessions, "all").map((session) => session.id)).toEqual(["p-dec", "c-dec", "c-nov"]);
    expect(historyList(sessions, "completed").map((session) => session.id)).toEqual(["c-dec", "c-nov"]);
    expect(historyList(sessions, "partial").map((session) => session.id)).toEqual(["p-dec"]);
    expect(historyCounts(sessions)).toEqual({ all: 3, completed: 2, partial: 1 });
  });

  it("somma sessioni, serie completate e tempo", () => {
    expect(historyTotals(historyList(sessions, "all"))).toEqual({ sessions: 3, sets: 7, seconds: 9000 });
    expect(historyTotals([])).toEqual({ sessions: 0, sets: 0, seconds: 0 });
  });

  it("raggruppa per mese locale", () => {
    const months = groupByMonth(historyList(sessions, "all"));
    expect(months.map((month) => [month.key, month.sessions.length])).toEqual([
      ["2026-12", 2],
      ["2026-11", 1],
    ]);
    expect(months[0]?.month).toEqual(new Date(2026, 11, 1));
  });
});
