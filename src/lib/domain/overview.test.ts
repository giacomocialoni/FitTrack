import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry } from "../../../tests/builders";
import { overview } from "./overview";
import type { Session } from "./types";

const plan = makePlan("p", [repsEntry("distensioni-manubri-panca-piana", 3, 10, 20)]);
// Domenica 13 dicembre 2026: la settimana è partita lunedì 7.
const now = new Date(2026, 11, 13, 10, 30);

function sessionsOn(...startedAt: string[]): Session[] {
  return startedAt.map((date, index) => concludedSession(plan, date, { id: `s${index}` }));
}

describe("overview (§6.1)", () => {
  it("conta gli allenamenti della settimana rispetto all'obiettivo", () => {
    const sessions = sessionsOn("2026-12-07T07:00:00+01:00", "2026-12-12T11:00:00+01:00", "2026-12-06T10:00:00+01:00");
    expect(overview(sessions, 3, now).week).toEqual({ done: 2, goal: 3, reached: false });
    expect(overview(sessions, 2, now).week).toEqual({ done: 2, goal: 2, reached: true });
  });

  it("conta gli allenamenti del mese in corso, anche nelle settimane a cavallo", () => {
    const sessions = sessionsOn("2026-11-30T18:00:00+01:00", "2026-12-01T18:00:00+01:00", "2026-12-13T08:00:00+01:00");
    expect(overview(sessions, 3, now).month).toBe(2);
  });

  it("dice quanti giorni sono passati dall'ultimo allenamento", () => {
    expect(overview(sessionsOn("2026-12-13T08:00:00+01:00"), 3, now).daysSinceLast).toBe(0);
    expect(overview(sessionsOn("2026-12-12T23:50:00+01:00"), 3, now).daysSinceLast).toBe(1);
    expect(overview(sessionsOn("2026-12-01T18:00:00+01:00", "2026-12-09T18:00:00+01:00"), 3, now).daysSinceLast).toBe(4);
    expect(overview([], 3, now).daysSinceLast).toBeNull();
  });

  it("non conta le sessioni senza serie completate", () => {
    const empty = concludedSession(plan, "2026-12-12T18:00:00+01:00", { status: "partial", completeAll: false });
    expect(overview([empty], 1, now)).toEqual({
      week: { done: 0, goal: 1, reached: false },
      streak: 0,
      month: 0,
      daysSinceLast: null,
    });
  });

  it("conta le settimane consecutive con l'obiettivo, compresa quella in corso se raggiunto", () => {
    const sessions = sessionsOn(
      "2026-12-07T07:00:00+01:00",
      "2026-12-09T07:00:00+01:00",
      "2026-12-01T18:00:00+01:00",
      "2026-12-03T18:00:00+01:00",
    );
    expect(overview(sessions, 2, now).streak).toBe(2);
    expect(overview(sessions, 3, now).streak).toBe(0);
  });

  it("con un orologio indietro l'ultimo allenamento resta \"oggi\", non nel futuro", () => {
    expect(overview(sessionsOn("2026-12-15T08:00:00+01:00"), 3, now).daysSinceLast).toBe(0);
  });
});
