/**
 * Fase 5: con il backup demo, la Home di domenica 13 dicembre 2026 deve mostrare
 * questi numeri. Sono stati ricavati a parte dal file della v1 (piano di lavoro, fase 5).
 */
import { describe, expect, it } from "vitest";
import { parseImportText } from "../src/lib/data/formats";
import { latestWeight } from "../src/lib/domain/body-weight";
import { calendarMonth, indexCalendar } from "../src/lib/domain/calendar";
import { overview } from "../src/lib/domain/overview";
import { countPlanSets, estimatePlanMinutes, plansBySuggestion } from "../src/lib/domain/plans";
import { defaultPreferences } from "../src/lib/domain/types";
import demoText from "./fixtures/fitbro-demo-year.json?raw";

const demo = parseImportText(demoText);
const now = new Date(2026, 11, 13, 10, 30);
const index = indexCalendar({ sessions: demo.sessions, creatine: demo.creatine, restDays: [] });

describe("Home con il backup demo, domenica 13 dicembre 2026", () => {
  it("obiettivo settimanale, settimane consecutive, mese e ultimo allenamento", () => {
    expect(defaultPreferences.weeklyGoal).toBe(3);
    expect(overview(demo.sessions, defaultPreferences.weeklyGoal, now)).toEqual({
      week: { done: 5, goal: 3, reached: true },
      streak: 7,
      month: 7,
      daysSinceLast: 1,
    });
  });

  it("consiglia la scheda fatta meno di recente, con la durata stimata", () => {
    const next = plansBySuggestion(demo.plans, demo.sessions)[0];
    expect(next?.name).toBe("[DEMO] Core");
    expect(next && { exercises: next.exercises.length, sets: countPlanSets(next), minutes: estimatePlanMinutes(next) }).toEqual({
      exercises: 3,
      sets: 9,
      minutes: 20,
    });
  });

  it("calendario di dicembre: allenamenti, percentuale media e creatina", () => {
    const december = calendarMonth({ year: 2026, month: 11 }, index, now);
    expect(december.summary).toEqual({ workouts: 7, averagePercent: 84, creatineDays: 10 });
    const days = new Map(december.weeks.flat().flatMap((day) => (day ? [[day.key, day] as const] : [])));
    expect(days.get("2026-12-08")?.workout).toEqual({ category: "back", percent: 21 });
    expect(days.get("2026-12-10")?.workout).toEqual({ category: "legs", percent: 65 });
    expect(days.get("2026-12-12")).toMatchObject({ workout: { category: "arms", percent: 100 }, creatine: false });
    expect(days.get("2026-12-11")).toMatchObject({ workout: { category: "full-body", percent: 100 }, creatine: true });
    expect(days.get("2026-12-13")).toMatchObject({ workout: null, creatine: false, today: true });
    expect(days.get("2026-12-14")).toMatchObject({ future: true });
    const trained = [...days.values()].filter((day) => day.workout !== null).map((day) => day.key);
    expect(trained).toEqual(["2026-12-01", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-10", "2026-12-11", "2026-12-12"]);
  });

  it("calendario di novembre", () => {
    expect(calendarMonth({ year: 2026, month: 10 }, index, now).summary).toEqual({
      workouts: 21,
      averagePercent: 89,
      creatineDays: 22,
    });
  });

  it("ultimo peso e variazione rispetto alla misura precedente", () => {
    const weight = latestWeight(demo.bodyWeight);
    expect(weight?.latest).toMatchObject({ weightKg: 78.1, measuredAt: "2026-12-10T07:53:00+01:00" });
    expect(weight?.change).toBe(0);
  });
});
