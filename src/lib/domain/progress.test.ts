import { describe, expect, it } from "vitest";
import { cardioEntry, concludedSession, makePlan, repsEntry, timeEntry } from "../../../tests/builders";
import {
  busiestGroup,
  exerciseHistories,
  exerciseMetrics,
  exerciseRecords,
  exerciseSeries,
  exerciseWindow,
  groupPeriods,
  primaryGroup,
  recentRecord,
  weekNumbers,
  weekSetsByGroup,
  weeklyGroupSets,
} from "./progress";
import type { Session } from "./types";

const bench = "distensioni-manubri-panca-piana"; // Petto; secondari Tricipiti e deltoidi anteriori
const pushUp = "piegamenti-sulle-braccia"; // Petto, a corpo libero
const plank = "plank"; // a tempo
const walk = "camminata-tapis-roulant"; // cardio
const curl = "curl-manubri"; // Bicipiti; secondari brachiale e brachioradiale

// Giovedì 10 dicembre 2026: la settimana parte lunedì 7.
const now = new Date(2026, 11, 10, 20);

describe("la settimana in numeri (§6.7)", () => {
  const plan = makePlan("p", [repsEntry(bench, 3, 10, 20)]);
  const sessions: Session[] = [
    concludedSession(plan, "2026-12-08T18:00:00+01:00", { id: "full" }),
    concludedSession(plan, "2026-12-09T18:00:00+01:00", {
      id: "one-set",
      status: "partial",
      edit: (exercises) => {
        for (const set of exercises[0]?.sets.slice(1) ?? []) {
          set.completedAt = null;
        }
      },
    }),
    concludedSession(plan, "2026-12-10T08:00:00+01:00", { id: "empty", status: "partial", completeAll: false }),
    concludedSession(plan, "2026-12-04T18:00:00+01:00", { id: "last-week" }),
  ];

  it("conta allenamenti, serie completate e volume da lunedì", () => {
    expect(weekNumbers(sessions, now)).toEqual({ workouts: 2, sets: 4, volumeKg: 800 });
  });

  it("mette in classifica le serie per gruppo principale", () => {
    const mixed = makePlan("m", [repsEntry(bench, 3, 10, 20), timeEntry(plank, 2, 30)]);
    const bodyweight = makePlan("b", [repsEntry(pushUp, 4, 12, 0)]);
    const week = [
      concludedSession(mixed, "2026-12-07T18:00:00+01:00", { id: "a" }),
      concludedSession(bodyweight, "2026-12-09T18:00:00+01:00", { id: "b" }),
      concludedSession(bodyweight, "2026-12-01T18:00:00+01:00", { id: "old" }),
    ];
    expect(weekSetsByGroup(week, now)).toEqual([
      { group: "Petto", sets: 7 },
      { group: "Addome", sets: 2 },
    ]);
  });

  it("riconosce il gruppo salvato, poi quello del catalogo, poi il nome salvato", () => {
    const [exercise] = concludedSession(plan, "2026-12-08T18:00:00+01:00").exercises;
    if (!exercise) {
      throw new Error("manca l'esercizio");
    }
    expect(primaryGroup({ ...exercise, group: " petto " })).toBe("Petto");
    expect(primaryGroup({ ...exercise, group: "" })).toBe("Petto");
    expect(primaryGroup({ ...exercise, exerciseId: "sconosciuto", group: "Mobilità" })).toBe("Mobilità");
    expect(primaryGroup({ ...exercise, exerciseId: "sconosciuto", group: "" })).toBe("Altro");
  });
});

describe("analisi per gruppo muscolare (§6.7, §7.8)", () => {
  const plan = makePlan("p", [repsEntry(bench, 3, 10, 20)]);
  const sessions = [
    concludedSession(plan, "2026-11-30T18:00:00+01:00", { id: "previous-week" }),
    concludedSession(plan, "2026-12-08T18:00:00+01:00", { id: "this-week" }),
  ];

  it("confronta 7, 30 e 365 giorni con il periodo precedente, muscoli secondari compresi", () => {
    expect(groupPeriods(sessions, "Tricipiti", now)).toEqual([
      { days: 7, current: 3, previous: 3, change: { kind: "percent", value: 0 } },
      { days: 30, current: 6, previous: 0, change: { kind: "new" } },
      { days: 365, current: 6, previous: 0, change: { kind: "new" } },
    ]);
  });

  it("conta le serie settimana per settimana, fino a quella in corso", () => {
    expect(weeklyGroupSets(sessions, "Petto", 3, now)).toEqual([
      { weekStart: new Date(2026, 10, 23).getTime(), sets: 0 },
      { weekStart: new Date(2026, 10, 30).getTime(), sets: 3 },
      { weekStart: new Date(2026, 11, 7).getTime(), sets: 3 },
    ]);
  });

  it("propone il gruppo più allenato negli ultimi 30 giorni", () => {
    const curls = makePlan("c", [repsEntry(curl, 3, 10, 12)]);
    expect(busiestGroup([concludedSession(curls, "2026-12-08T18:00:00+01:00")], now)).toBe("Bicipiti");
    expect(busiestGroup([], now)).toBe("Petto");
  });
});

describe("andamento e record per esercizio (§6.7)", () => {
  const first = concludedSession(makePlan("p1", [repsEntry(bench, 3, 10, 20), cardioEntry(walk, 1, 1200)]), "2026-11-30T18:00:00+01:00", {
    id: "s1",
    edit: (exercises) => {
      const cardio = exercises.find((exercise) => exercise.exerciseId === walk);
      const set = cardio?.measure === "cardio" ? cardio.sets[0] : undefined;
      if (set) {
        set.distanceKm = 1.5;
      }
    },
  });
  const sessions = [
    first,
    concludedSession(makePlan("p5", [timeEntry(plank, 2, 30)]), "2026-12-05T18:00:00+01:00", { id: "s5" }),
    concludedSession(makePlan("p2", [cardioEntry(walk, 1, 1500)]), "2026-12-07T18:00:00+01:00", { id: "s2" }),
    concludedSession(makePlan("p3", [repsEntry(bench, 3, 8, 22.5)]), "2026-12-08T18:00:00+01:00", { id: "s3" }),
    concludedSession(makePlan("p4", [repsEntry(pushUp, 3, 12, 0)]), "2026-12-09T18:00:00+01:00", { id: "s4" }),
  ];
  const histories = exerciseHistories(sessions);
  const find = (exerciseId: string) => {
    const history = histories.find((item) => item.exerciseId === exerciseId);
    if (!history) {
      throw new Error(`manca ${exerciseId}`);
    }
    return history;
  };

  it("elenca gli esercizi fatti, dal più recente", () => {
    expect(histories.map((history) => history.exerciseId)).toEqual([pushUp, bench, walk, plank]);
  });

  it("a ripetizioni: ultimo risultato, record di carico e di ripetizioni", () => {
    const history = find(bench);
    expect(exerciseRecords(history)).toEqual({
      measure: "reps",
      lastDate: "2026-12-08T18:00:00+01:00",
      lastWeightKg: 22.5,
      lastReps: 8,
      bestWeightKg: 22.5,
      bestReps: 10,
    });
    expect(exerciseMetrics(history)).toEqual(["weight", "reps"]);
    expect(exerciseSeries(history, "weight").map((point) => [point.sessionId, point.value])).toEqual([
      ["s1", 20],
      ["s3", 22.5],
    ]);
  });

  it("senza carico segue solo le ripetizioni", () => {
    const history = find(pushUp);
    expect(exerciseMetrics(history)).toEqual(["reps"]);
    expect(exerciseRecords(history)).toMatchObject({ bestWeightKg: 0, bestReps: 12 });
  });

  it("a tempo: la serie più lunga", () => {
    const history = find(plank);
    expect(exerciseRecords(history)).toEqual({ measure: "time", lastDate: "2026-12-05T18:00:00+01:00", bestDurationSeconds: 30 });
    expect(exerciseMetrics(history)).toEqual(["duration"]);
  });

  it("cardio: durata e distanza totali, senza inventare la distanza che manca", () => {
    const history = find(walk);
    expect(exerciseRecords(history)).toEqual({
      measure: "cardio",
      lastDate: "2026-12-07T18:00:00+01:00",
      bestDurationSeconds: 1500,
      bestDistanceKm: 1.5,
    });
    expect(exerciseMetrics(history)).toEqual(["duration", "distance"]);
    expect(exerciseSeries(history, "duration").map((point) => point.value)).toEqual([1200, 1500]);
    expect(exerciseSeries(history, "distance").map((point) => point.sessionId)).toEqual(["s1"]);
  });

  it("il carico segue solo gli allenamenti fatti con carico", () => {
    const [mixed] = exerciseHistories([
      concludedSession(makePlan("a", [repsEntry(bench, 3, 10, 20)]), "2026-12-01T18:00:00+01:00", { id: "with" }),
      concludedSession(makePlan("b", [repsEntry(bench, 3, 15, 0)]), "2026-12-03T18:00:00+01:00", { id: "without" }),
    ]);
    if (!mixed) {
      throw new Error("manca lo storico");
    }
    expect(exerciseSeries(mixed, "weight").map((point) => point.sessionId)).toEqual(["with"]);
    expect(exerciseSeries(mixed, "reps").map((point) => point.sessionId)).toEqual(["with", "without"]);
  });

  it("segna il record principale battuto negli ultimi 30 giorni (§7.12)", () => {
    // Panca: 20 kg, poi 22,5 kg l'8 dicembre.
    expect(recentRecord(find(bench), now)?.sessionId).toBe("s3");
    expect(recentRecord(find(bench), new Date(2027, 0, 6, 20))?.sessionId).toBe("s3");
    expect(recentRecord(find(bench), new Date(2027, 0, 7, 20))).toBeNull();
    // Una volta sola: nessun confronto, nessun record.
    expect(recentRecord(find(pushUp), now)).toBeNull();
    expect(recentRecord(find(plank), now)).toBeNull();
    // Cardio con la distanza: conta la distanza, e la sessione senza non la batte.
    expect(recentRecord(find(walk), now)).toBeNull();

    const reps = (startedAt: string, count: number, id: string) =>
      concludedSession(makePlan(id, [repsEntry(pushUp, 3, count, 0)]), startedAt, { id });
    const [bodyweight] = exerciseHistories([
      reps("2026-12-01T18:00:00+01:00", 10, "a"),
      reps("2026-12-03T18:00:00+01:00", 12, "b"),
      reps("2026-12-05T18:00:00+01:00", 12, "c"),
    ]);
    // A corpo libero contano le ripetizioni; eguagliare il record non basta.
    expect(recentRecord(bodyweight!, now)?.sessionId).toBe("b");
  });

  it("il periodo del grafico: ultimi 3 o 12 mesi fino ad adesso, oppure dal giorno della prima sessione", () => {
    const history = find(bench);
    expect(exerciseWindow(history, 90, now)).toEqual({ from: new Date(2026, 8, 12).getTime(), to: now.getTime() });
    expect(exerciseWindow(history, 365, now)).toEqual({ from: new Date(2025, 11, 11).getTime(), to: now.getTime() });
    expect(exerciseWindow(history, "all", now)).toEqual({ from: new Date(2026, 10, 30).getTime(), to: now.getTime() });
  });
});
