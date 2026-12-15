/**
 * Fase 6: Stats con il backup demo (un anno di dati), domenica 13 dicembre 2026.
 * Ogni numero si confronta con un conto fatto qui direttamente sul file, senza le regole dell'app.
 */
import { describe, expect, it } from "vitest";
import { parseImportText } from "../src/lib/data/formats";
import { recentWeights } from "../src/lib/domain/body-weight";
import { historyCounts, historyList, historyTotals } from "../src/lib/domain/history";
import { exerciseHistories, weekNumbers } from "../src/lib/domain/progress";
import { formatTotalTime } from "../src/lib/ui/format";
import demoText from "./fixtures/fitbro-demo-year.json?raw";

const demo = parseImportText(demoText);
const now = new Date(2026, 11, 13, 10, 30);

const doneCount = (sets: readonly { completedAt: string | null }[]) => sets.filter((set) => set.completedAt !== null).length;

describe("Stats con il backup demo, domenica 13 dicembre 2026", () => {
  it("storico: quanti allenamenti, serie e tempo", () => {
    const concluded = demo.sessions.filter((session) => session.status === "completed" || session.status === "partial");
    const counts = historyCounts(demo.sessions);
    expect(counts).toEqual({
      all: concluded.length,
      completed: concluded.filter((session) => session.status === "completed").length,
      partial: concluded.filter((session) => session.status === "partial").length,
    });
    expect(counts).toEqual({ all: 151, completed: 123, partial: 28 });

    const totals = historyTotals(historyList(demo.sessions, "all"));
    const sets = concluded.reduce(
      (total, session) => total + session.exercises.reduce((sum, exercise) => sum + doneCount(exercise.sets), 0),
      0,
    );
    const seconds = concluded.reduce((total, session) => total + session.elapsedSeconds, 0);
    expect(totals).toEqual({ sessions: 151, sets, seconds });
    expect(formatTotalTime(totals.seconds)).toBe("134 h");
  });

  it("la settimana in numeri: dal lunedì 7 a oggi", () => {
    const monday = new Date(2026, 11, 7).getTime();
    const week = demo.sessions.filter((session) => Date.parse(session.startedAt) >= monday);
    const sets = week.reduce(
      (total, session) => total + session.exercises.reduce((sum, exercise) => sum + doneCount(exercise.sets), 0),
      0,
    );
    const volume = week.reduce(
      (total, session) =>
        total +
        session.exercises.reduce(
          (sum, exercise) =>
            exercise.measure === "reps"
              ? sum +
                exercise.sets
                  .filter((set) => set.completedAt !== null)
                  .reduce((acc, set) => acc + set.weightKg * set.reps, 0)
              : sum,
          0,
        ),
      0,
    );
    expect(weekNumbers(demo.sessions, now)).toEqual({ workouts: 5, sets, volumeKg: Math.round(volume * 100) / 100 });
  });

  it("un andamento per ogni esercizio con almeno una serie fatta", () => {
    const ids = new Set(
      demo.sessions.flatMap((session) =>
        session.exercises.filter((exercise) => doneCount(exercise.sets) > 0).map((exercise) => exercise.exerciseId),
      ),
    );
    expect(new Set(exerciseHistories(demo.sessions).map((history) => history.exerciseId))).toEqual(ids);
  });

  it("peso: ultima misura e variazione", () => {
    const sorted = [...demo.bodyWeight].sort((first, second) => Date.parse(first.measuredAt) - Date.parse(second.measuredAt));
    const [latest, previous] = recentWeights(demo.bodyWeight, 5);
    expect(latest?.entry).toEqual(sorted.at(-1));
    expect(latest?.change).toBe(Math.round(((sorted.at(-1)?.weightKg ?? 0) - (sorted.at(-2)?.weightKg ?? 0)) * 10) / 10);
    expect(previous?.entry).toEqual(sorted.at(-2));
  });
});
