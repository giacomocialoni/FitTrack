import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry } from "../../../tests/builders";
import {
  calendarDay,
  calendarMonth,
  compareMonths,
  indexCalendar,
  monthOf,
  monthWeeks,
  shiftMonth,
  withCreatineDay,
} from "./calendar";
import type { Plan, Session } from "./types";

const bench = "distensioni-manubri-panca-piana";
const push: Plan = { ...makePlan("push", [repsEntry(bench, 2, 10, 20)]), category: "chest" };
const legs: Plan = { ...makePlan("legs", [repsEntry("squat-corpo-libero", 2, 10, 0)]), category: "legs" };
// Domenica 13 dicembre 2026, a metà mattina.
const now = new Date(2026, 11, 13, 10, 30);

/** Sessione con la metà delle serie completate: 50%. */
function half(plan: Plan, startedAt: string): Session {
  return concludedSession(plan, startedAt, {
    status: "partial",
    edit: (exercises) => {
      for (const exercise of exercises) {
        exercise.sets.forEach((set, index) => {
          set.completedAt = index === 0 ? startedAt : null;
        });
      }
    },
  });
}

describe("mesi", () => {
  it("si spostano avanti e indietro attraverso gli anni", () => {
    expect(monthOf(now)).toEqual({ year: 2026, month: 11 });
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2027, month: 0 }, -1)).toEqual({ year: 2026, month: 11 });
    expect(shiftMonth({ year: 2026, month: 11 }, -12)).toEqual({ year: 2025, month: 11 });
  });

  it("si confrontano", () => {
    expect(compareMonths({ year: 2026, month: 10 }, { year: 2026, month: 11 })).toBeLessThan(0);
    expect(compareMonths({ year: 2027, month: 0 }, { year: 2026, month: 11 })).toBeGreaterThan(0);
    expect(compareMonths(monthOf(now), { year: 2026, month: 11 })).toBe(0);
  });
});

describe("monthWeeks", () => {
  it("parte dal lunedì e lascia vuote le caselle fuori dal mese", () => {
    const weeks = monthWeeks({ year: 2026, month: 11 });
    // Il 1° dicembre 2026 è un martedì.
    expect(weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks.at(-1)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null, null]);
    expect(weeks).toHaveLength(5);
  });

  it("usa 4 settimane quando il mese le riempie e 6 quando serve", () => {
    // Febbraio 2027 inizia di lunedì e ha 28 giorni; agosto 2027 inizia di domenica.
    expect(monthWeeks({ year: 2027, month: 1 })).toHaveLength(4);
    expect(monthWeeks({ year: 2027, month: 7 })).toHaveLength(6);
    expect(monthWeeks({ year: 2027, month: 7 })[0]).toEqual([null, null, null, null, null, null, "2027-08-01"]);
  });
});

describe("calendarDay", () => {
  it("con più sessioni mostra categoria e percentuale della più alta", () => {
    const sessions = [half(legs, "2026-12-12T08:00:00+01:00"), concludedSession(push, "2026-12-12T18:00:00+01:00")];
    const day = calendarDay("2026-12-12", indexCalendar({ sessions, creatine: [], restDays: [] }), now);
    expect(day.workout).toEqual({ category: "chest", percent: 100 });
    expect(day.sessions.map((session) => session.planId)).toEqual(["legs", "push"]);
  });

  it("mette le sessioni nel giorno locale in cui sono iniziate", () => {
    const lateEvening = concludedSession(push, "2026-12-11T23:50:00+01:00", { id: "tardi" });
    // 23:30 UTC del 12 dicembre è già il 13 in Italia.
    const afterMidnight = concludedSession(legs, "2026-12-12T23:30:00Z", { id: "notte" });
    const index = indexCalendar({ sessions: [lateEvening, afterMidnight], creatine: [], restDays: [] });
    expect(calendarDay("2026-12-11", index, now).sessions.map((session) => session.id)).toEqual(["tardi"]);
    expect(calendarDay("2026-12-13", index, now).sessions.map((session) => session.id)).toEqual(["notte"]);
  });

  it("elenca le sessioni senza serie completate, ma non le conta come allenamento", () => {
    const empty = concludedSession(push, "2026-12-10T18:00:00+01:00", { status: "partial", completeAll: false });
    const day = calendarDay("2026-12-10", indexCalendar({ sessions: [empty], creatine: [], restDays: [4] }), now);
    expect(day.sessions).toHaveLength(1);
    expect(day.workout).toBeNull();
    // Giovedì è un giorno di riposo e non ci si è allenati.
    expect(day.restDay).toBe(true);
  });

  it("mostra il riposo programmato solo nei giorni senza allenamento", () => {
    const index = indexCalendar({
      sessions: [concludedSession(push, "2026-12-12T10:00:00+01:00")],
      creatine: [],
      restDays: [6, 0],
    });
    expect(calendarDay("2026-12-12", index, now).restDay).toBe(false);
    expect(calendarDay("2026-12-13", index, now).restDay).toBe(true);
    expect(calendarDay("2026-12-20", index, now)).toMatchObject({ restDay: true, future: true });
    expect(calendarDay("2026-12-14", index, now).restDay).toBe(false);
  });

  it("riconosce creatina, oggi e i giorni futuri", () => {
    const index = indexCalendar({ sessions: [], creatine: ["2026-12-13"], restDays: [] });
    expect(calendarDay("2026-12-13", index, now)).toMatchObject({ creatine: true, today: true, future: false });
    expect(calendarDay("2026-12-12", index, now)).toMatchObject({ creatine: false, today: false, future: false });
    expect(calendarDay("2026-12-14", index, now)).toMatchObject({ today: false, future: true });
  });
});

describe("calendarMonth", () => {
  it("riassume allenamenti, percentuale media e giorni di creatina del mese", () => {
    const sessions = [
      concludedSession(push, "2026-11-30T18:00:00+01:00"),
      concludedSession(push, "2026-12-01T18:00:00+01:00"),
      half(legs, "2026-12-03T18:00:00+01:00"),
      half(legs, "2026-12-03T19:30:00+01:00"),
      concludedSession(legs, "2026-12-05T10:00:00+01:00", { status: "partial", completeAll: false }),
    ];
    const creatine = ["2026-11-30", "2026-12-01", "2026-12-02", "2027-01-01"];
    const month = calendarMonth({ year: 2026, month: 11 }, indexCalendar({ sessions, creatine, restDays: [] }), now);
    // Tre allenamenti (100, 50, 50): la sessione senza serie completate non conta.
    expect(month.summary).toEqual({ workouts: 3, averagePercent: 67, creatineDays: 2 });
    expect(month.weeks.flat().filter((day) => day !== null)).toHaveLength(31);
  });

  it("senza allenamenti non ha una percentuale media", () => {
    const month = calendarMonth({ year: 2026, month: 10 }, indexCalendar({ sessions: [], creatine: [], restDays: [] }), now);
    expect(month.summary).toEqual({ workouts: 0, averagePercent: null, creatineDays: 0 });
  });
});

describe("withCreatineDay", () => {
  it("segna e toglie un giorno, tenendo i giorni unici e in ordine", () => {
    const dates = ["2026-12-01", "2026-12-10"];
    expect(withCreatineDay(dates, "2026-12-05", true)).toEqual(["2026-12-01", "2026-12-05", "2026-12-10"]);
    expect(withCreatineDay(dates, "2026-12-10", true)).toEqual(dates);
    expect(withCreatineDay(dates, "2026-12-01", false)).toEqual(["2026-12-10"]);
    expect(withCreatineDay(dates, "2026-12-02", false)).toEqual(dates);
  });
});
