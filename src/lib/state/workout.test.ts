import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { makePlan, repsEntry, timeEntry } from "../../../tests/builders";
import { elapsedSeconds, restState, setTimerState } from "../domain/timers";
import { toaster } from "../ui/toast.svelte";
import { AppState } from "./app.svelte";
import { sessionToastScope, WorkoutController } from "./workout.svelte";

const start = Date.parse("2026-12-13T10:00:00+01:00");
const plan = makePlan(
  "spinta",
  [repsEntry("panca-piana-bilanciere", 3, 8, 40, 90), timeEntry("plank", 2, 30, 0, 45)],
  "Spinta",
);

interface Harness {
  name: string;
  app: AppState;
  workout: WorkoutController;
  clock: { now: number };
  alerts: { count: number };
}

async function open(name = `workout-${crypto.randomUUID()}`, clock = { now: start }): Promise<Harness> {
  const app = new AppState({ databaseName: name, storage: () => null });
  await app.start();
  const alerts = { count: 0 };
  const workout = new WorkoutController(app, { now: () => clock.now, alert: () => (alerts.count += 1) });
  return { name, app, workout, clock, alerts };
}

/** Chiude e riapre l'archivio, come una ricarica della pagina o una riapertura dell'app. */
async function reload(harness: Harness): Promise<Harness> {
  harness.app.closeDatabase();
  return open(harness.name, harness.clock);
}

function entryId(harness: Harness, index: number): string {
  return harness.workout.session!.exercises[index]!.id;
}

describe("avvio", () => {
  it("avvia da una scheda, e un solo allenamento alla volta", async () => {
    const harness = await open();
    expect(await harness.workout.startFromPlan(plan)).toBe("started");
    const session = harness.workout.session!;
    expect(session).toMatchObject({ planId: "spinta", planName: "Spinta", status: "running" });

    expect(await harness.workout.startFromPlan(plan)).toBe("busy");
    expect(await harness.workout.startFree()).toBe("busy");
    expect(harness.workout.session).toBe(session);
    harness.app.closeDatabase();
  });

  it("non avvia una scheda senza esercizi", async () => {
    const harness = await open();
    expect(await harness.workout.startFromPlan(makePlan("vuota", []))).toBe("empty");
    expect(harness.workout.session).toBeNull();
    harness.app.closeDatabase();
  });
});

describe("ripresa dopo una ricarica", () => {
  it("la sessione torna identica e il recupero è esatto", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    harness.clock.now = start + 60_000;
    const bench = entryId(harness, 0);
    expect(await harness.workout.completeSet(bench)).toEqual({ entryId: bench, setIndex: 0 });

    const again = await reload(harness);
    const restored = again.app.data.activeSession!;
    expect(restored).toEqual(harness.app.data.activeSession);
    expect(restState(restored, start + 100_000)).toEqual({ kind: "running", remainingSeconds: 50, durationSeconds: 90 });
    expect(elapsedSeconds(restored, start + 100_000)).toBe(100);
    again.app.closeDatabase();
  });

  it("la pausa resta, e alla ripresa il tempo riparte da dove si era fermato", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    harness.clock.now = start + 120_000;
    expect(await harness.workout.pause()).toBe(true);

    const again = await reload(harness);
    again.clock.now = start + 600_000;
    expect(again.workout.session).toMatchObject({ status: "paused" });
    expect(elapsedSeconds(again.workout.session!, again.clock.now)).toBe(120);
    expect(await again.workout.resume()).toBe(true);
    again.clock.now += 30_000;
    expect(elapsedSeconds(again.workout.session!, again.clock.now)).toBe(150);
    again.app.closeDatabase();
  });

  it("il timer della serie continua e registra la durata effettiva", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    const plank = entryId(harness, 1);
    harness.clock.now = start + 10_000;
    expect(await harness.workout.startSetTimer(plank)).toBe(true);

    const again = await reload(harness);
    again.clock.now = start + 25_000;
    expect(setTimerState(again.workout.session!, again.clock.now)).toMatchObject({ kind: "running", remainingSeconds: 15 });
    again.clock.now = start + 45_000;
    expect(await again.workout.finishSetTimer()).toEqual({ entryId: plank, setIndex: 0 });
    expect(again.workout.session!.exercises[1]!.sets[0]).toMatchObject({ durationSeconds: 35 });
    expect(restState(again.workout.session!, again.clock.now)).toMatchObject({ kind: "running", durationSeconds: 45 });
    again.app.closeDatabase();
  });
});

describe("conclusione", () => {
  it("salva nello storico e chiude l'allenamento, anche dopo una ricarica", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    await harness.workout.completeSet(entryId(harness, 0));
    harness.clock.now = start + 300_000;
    const summary = await harness.workout.finish();
    expect(summary).toMatchObject({ completedSets: 1, plannedSets: 5, session: { status: "partial", elapsedSeconds: 300 } });
    expect(harness.workout.summary).toBe(summary);
    expect(harness.app.data.activeSession).toBeNull();
    expect(harness.app.data.sessions).toHaveLength(1);

    const again = await reload(harness);
    expect(again.app.data.activeSession).toBeNull();
    expect(again.app.data.sessions).toEqual([summary!.session]);
    again.app.closeDatabase();
  });

  it("senza serie completate non si conclude nulla", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    expect(await harness.workout.finish()).toBeNull();
    expect(harness.workout.session).not.toBeNull();
    expect(harness.app.data.sessions).toEqual([]);
    harness.app.closeDatabase();
  });

  it("scartare non salva nulla", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    await harness.workout.completeSet(entryId(harness, 0));
    expect(await harness.workout.discard()).toBe(true);
    const again = await reload(harness);
    expect(again.app.data.activeSession).toBeNull();
    expect(again.app.data.sessions).toEqual([]);
    again.app.closeDatabase();
  });

  it("un allenamento libero si salva come scheda, una volta sola", async () => {
    const harness = await open();
    expect(await harness.workout.startFree()).toBe("started");
    expect(await harness.workout.addExercises(["curl-manubri"])).toBe(true);
    await harness.workout.completeSet(entryId(harness, 0));
    await harness.workout.finish();

    const saved = await harness.workout.saveAsPlan("Braccia", "arms");
    expect(saved).toMatchObject({ name: "Braccia", category: "arms", exercises: [{ exerciseId: "curl-manubri", sets: 1 }] });
    expect(harness.workout.savedPlan).toBe(saved);
    expect(await harness.workout.saveAsPlan("Ancora", "arms")).toBeNull();

    const again = await reload(harness);
    expect(again.app.data.plans).toEqual([saved]);
    again.app.closeDatabase();
  });
});

describe("messaggi e annulla", () => {
  it("Annulla dopo una serie torna a prima, ma solo se nel frattempo nulla è cambiato", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    const bench = entryId(harness, 0);
    const before = harness.workout.session;
    await harness.workout.completeSet(bench);
    const toast = toaster.items.at(-1)!;
    expect(toast.message).toBe("Serie 1 registrata.");
    toast.action!.run();
    expect(harness.workout.session).toBe(before);

    await harness.workout.completeSet(bench);
    const late = toaster.items.at(-1)!;
    await harness.workout.pause();
    const paused = harness.workout.session;
    late.action!.run();
    expect(harness.workout.session).toBe(paused);
    harness.app.closeDatabase();
  });

  it("Annulla dopo l'ultima serie riporta anche all'esercizio di prima", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(makePlan("corta", [repsEntry("curl-manubri", 1, 10, 8, 30), repsEntry("dead-bug", 1, 10, 0, 30)]));
    await harness.workout.completeSet(entryId(harness, 0));
    expect(harness.workout.session!.selectedExerciseIndex).toBe(1);
    toaster.items.at(-1)!.action!.run();
    expect(harness.workout.session!.selectedExerciseIndex).toBe(0);
    expect(harness.workout.session!.exercises[0]!.sets[0]!.completedAt).toBeNull();
    harness.app.closeDatabase();
  });

  it("dice quando un esercizio è completato e quando sono finite tutte le serie", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(makePlan("corta", [repsEntry("curl-manubri", 1, 10, 8, 30), repsEntry("dead-bug", 1, 10, 0, 30)]));
    await harness.workout.completeSet(entryId(harness, 0));
    expect(toaster.items.at(-1)!.message).toBe("Esercizio completato: Curl con manubri.");
    harness.clock.now += 60_000;
    await harness.workout.completeSet(entryId(harness, 1));
    expect(toaster.items.at(-1)!.message).toBe("Tutte le serie completate: termina l'allenamento per salvarlo.");
    harness.app.closeDatabase();
  });

  it("mostra un messaggio dell'allenamento alla volta, senza toccare gli altri", async () => {
    const harness = await open();
    toaster.dismissScope(sessionToastScope);
    const others = toaster.items.length;
    toaster.show("Scheda salvata.");
    await harness.workout.startFromPlan(plan);
    const bench = entryId(harness, 0);
    await harness.workout.completeSet(bench);
    await harness.workout.skipRest();
    await harness.workout.completeSet(bench);
    expect(toaster.items.filter((toast) => toast.scope === sessionToastScope).map((toast) => toast.message)).toEqual([
      "Serie 2 registrata.",
    ]);
    expect(toaster.items).toHaveLength(others + 2);
    toaster.dismiss(toaster.items.find((toast) => toast.message === "Scheda salvata.")!.id);
    harness.app.closeDatabase();
  });

  it("le conferme a ogni serie sono piccole e restano nella schermata dell'allenamento", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(makePlan("corta", [repsEntry("curl-manubri", 2, 10, 8, 30)]));
    await harness.workout.completeSet(entryId(harness, 0));
    expect(toaster.items.at(-1)).toMatchObject({ message: "Serie 1 registrata.", compact: true, scope: sessionToastScope });
    harness.clock.now += 60_000;
    await harness.workout.completeSet(entryId(harness, 0));
    // L'invito a terminare resta grande: è la prossima cosa da fare.
    expect(toaster.items.at(-1)).toMatchObject({ compact: false, scope: sessionToastScope });

    toaster.show("Scheda salvata.");
    toaster.dismissScope(sessionToastScope);
    expect(toaster.items.map((toast) => toast.message)).toEqual(["Scheda salvata."]);
    harness.app.closeDatabase();
  });
});

describe("avviso di fine recupero e di fine serie", () => {
  it("suona una volta sola, appena il recupero finisce", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    await harness.workout.completeSet(entryId(harness, 0));
    harness.workout.watch(start + 89_000);
    expect(harness.alerts.count).toBe(0);
    harness.workout.watch(start + 90_200);
    harness.workout.watch(start + 90_450);
    expect(harness.alerts.count).toBe(1);
    harness.app.closeDatabase();
  });

  it("un recupero finito da un po' (app riaperta più tardi) non suona", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    await harness.workout.completeSet(entryId(harness, 0));
    const again = await reload(harness);
    again.workout.watch(start + 96_000);
    expect(again.alerts.count).toBe(0);
    again.app.closeDatabase();
  });

  it("suona quando la serie a tempo raggiunge l'obiettivo, non di nuovo dopo una pausa", async () => {
    const harness = await open();
    await harness.workout.startFromPlan(plan);
    await harness.workout.startSetTimer(entryId(harness, 1));
    harness.workout.watch(start + 29_000);
    harness.workout.watch(start + 30_100);
    expect(harness.alerts.count).toBe(1);

    harness.clock.now = start + 31_000;
    await harness.workout.pause();
    harness.clock.now = start + 60_000;
    await harness.workout.resume();
    harness.workout.watch(start + 60_500);
    expect(harness.alerts.count).toBe(1);
    harness.app.closeDatabase();
  });
});
