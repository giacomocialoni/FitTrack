import { describe, expect, it } from "vitest";
import { cardioEntry, concludedSession, makePlan, repsEntry, sequentialIds, timeEntry } from "../../../tests/builders";
import { createSessionFromPlan } from "./plans";
import { pauseSession, restState, resumeSession, setTimerState } from "./timers";
import type { Plan, RepsSessionExercise, Session, SessionExercise, TimeSessionExercise } from "./types";
import { parseActiveSession, parsePlan, parseSession } from "./validation";
import {
  addExercises,
  addSet,
  adjustRest,
  cancelSetTimer,
  completeSet,
  countOpenSets,
  createFreeSession,
  finishCheck,
  finishSession,
  finishSetTimer,
  isUpNext,
  nextPendingIndex,
  planFromSession,
  removeExercise,
  removeSet,
  replaceExercise,
  reusableSetValues,
  selectExercise,
  setBlock,
  setExerciseNote,
  setSessionNote,
  skipExercise,
  skipRest,
  startSetTimer,
  suggestPlanCategory,
  suggestPlanName,
  summarizeSession,
  unskipExercise,
  upcomingSet,
  updateSet,
} from "./workout";

const start = Date.parse("2026-12-13T10:00:00+01:00");
const iso = (time: number) => new Date(time).toISOString();

/** Panca 3 × 8 a 40 kg (recupero 90 s), plank 2 × 30 s (45 s), camminata 10 minuti (senza recupero). */
const plan: Plan = makePlan("spinta", [
  repsEntry("panca-piana-bilanciere", 3, 8, 40, 90),
  timeEntry("plank", 2, 30, 0, 45),
  cardioEntry("camminata-tapis-roulant", 1, 600, 0),
]);

function begin(from: Plan = plan): Session {
  return createSessionFromPlan(from, start, sequentialIds("s"));
}

/** Le serie della panca e del plank, col tipo giusto. */
const benchSets = (session: Session) => (session.exercises[0] as RepsSessionExercise).sets;
const plankSets = (session: Session) => (session.exercises[1] as TimeSessionExercise).sets;

const bench = "s-2";
const plank = "s-3";
const walk = "s-4";

/** Come l'archivio: ogni azione deve lasciare una sessione che si può salvare. */
function storable(session: Session): Session {
  expect(() => parseActiveSession(structuredClone(session))).not.toThrow();
  return session;
}

function markDone(session: Session, index: number): Session {
  return {
    ...session,
    exercises: session.exercises.map((exercise, position) =>
      position === index
        ? ({ ...exercise, sets: exercise.sets.map((set) => ({ ...set, completedAt: iso(start) })) } as SessionExercise)
        : exercise,
    ),
  };
}

/** Completa tutte le serie in ordine, con il timer per quelle a durata. */
function completeEverything(session: Session, from: number): { session: Session; now: number } {
  let now = from;
  let current = session;
  for (const exercise of session.exercises) {
    for (let index = 0; index < exercise.sets.length; index += 1) {
      now += 600_000;
      if (exercise.measure === "reps") {
        current = completeSet(current, exercise.id, now);
      } else {
        current = startSetTimer(current, exercise.id, now);
        now += exercise.durationTargetSeconds * 1000;
        current = finishSetTimer(current, now);
      }
    }
  }
  return { session: current, now };
}

describe("avvio", () => {
  it("un allenamento libero parte senza esercizi, in corso", () => {
    const free = storable(createFreeSession(start, () => "libero"));
    expect(free).toMatchObject({
      id: "libero",
      planId: null,
      planName: "Allenamento libero",
      planCategory: "generic",
      startedAt: iso(start),
      status: "running",
      runningSince: start,
      exercises: [],
    });
  });

  it("ogni serie parte con i valori dell'obiettivo", () => {
    const session = storable(begin());
    expect(session.exercises[0]!.sets).toEqual([
      { number: 1, reps: 8, weightKg: 40, rir: null, completedAt: null },
      { number: 2, reps: 8, weightKg: 40, rir: null, completedAt: null },
      { number: 3, reps: 8, weightKg: 40, rir: null, completedAt: null },
    ]);
  });
});

describe("serie a ripetizioni", () => {
  it("completa la prima serie da fare, poi parte il recupero dell'esercizio", () => {
    const session = begin();
    const after = storable(completeSet(session, bench, start + 60_000));
    expect(after.exercises[0]!.sets.map((set) => set.completedAt)).toEqual([iso(start + 60_000), null, null]);
    expect(restState(after, start + 61_000)).toEqual({ kind: "running", remainingSeconds: 89, durationSeconds: 90 });
    expect(session.exercises[0]!.sets[0]!.completedAt).toBeNull();
  });

  it("non completa durante il recupero né in pausa", () => {
    const resting = completeSet(begin(), bench, start + 60_000);
    expect(setBlock(resting, bench, start + 100_000)).toBe("resting");
    expect(completeSet(resting, bench, start + 100_000)).toBe(resting);

    const paused = pauseSession(begin(), start + 5000);
    expect(setBlock(paused, bench, start + 6000)).toBe("paused");
    expect(completeSet(paused, bench, start + 6000)).toBe(paused);
  });

  it("a recupero finito si prosegue: l'avviso resta finché non si completa la serie dopo", () => {
    const resting = completeSet(begin(), bench, start + 60_000);
    expect(restState(resting, start + 200_000)).toEqual({ kind: "finished", durationSeconds: 90 });
    const next = storable(completeSet(resting, bench, start + 200_000));
    expect(next.exercises[0]!.sets[1]!.completedAt).toBe(iso(start + 200_000));
    expect(restState(next, start + 201_000).kind).toBe("running");
    expect(skipRest(resting).restTimer).toBeNull();
  });

  it("il recupero non parte dopo l'ultima serie della sessione, né se vale 0", () => {
    const single = begin(makePlan("uno", [repsEntry("curl-manubri", 1, 10, 8, 60)]));
    expect(completeSet(single, "s-2", start + 30_000).restTimer).toBeNull();

    const noRest = begin(makePlan("zero", [repsEntry("curl-manubri", 2, 10, 8, 0)]));
    expect(completeSet(noRest, "s-2", start + 30_000).restTimer).toBeNull();

    const nextExercise = begin(
      makePlan("due", [repsEntry("curl-manubri", 1, 10, 8, 60), repsEntry("dead-bug", 1, 10, 0, 30)]),
    );
    expect(restState(completeSet(nextExercise, "s-2", start), start + 1000)).toMatchObject({
      kind: "running",
      durationSeconds: 60,
    });
  });

  it("un esercizio saltato o già finito non si completa", () => {
    const skipped = skipExercise(begin(), bench);
    expect(setBlock(skipped, bench, start)).toBe("skipped");
    expect(completeSet(skipped, bench, start)).toBe(skipped);

    const done = markDone(begin(), 0);
    expect(setBlock(done, bench, start)).toBe("done");
    expect(setBlock(done, "nessuno", start)).toBe("missing");
  });
});

describe("valori delle serie", () => {
  it("su una serie da fare, il nuovo carico passa alle successive con lo stesso valore", () => {
    const heavier = storable(updateSet(begin(), bench, 0, { weightKg: 42.5 }));
    expect(benchSets(heavier).map((set) => set.weightKg)).toEqual([42.5, 42.5, 42.5]);

    const pyramid = updateSet(begin(), bench, 2, { weightKg: 45 });
    expect(benchSets(updateSet(pyramid, bench, 0, { weightKg: 42.5 })).map((set) => set.weightKg)).toEqual([42.5, 42.5, 45]);
    expect(benchSets(updateSet(begin(), bench, 1, { reps: 6 })).map((set) => set.reps)).toEqual([8, 6, 6]);
  });

  it("la correzione di una serie completata non tocca le altre", () => {
    const done = completeSet(begin(), bench, start);
    const corrected = storable(updateSet(done, bench, 0, { reps: 6, rir: 2 }));
    expect(corrected.exercises[0]!.sets[0]).toMatchObject({ reps: 6, rir: 2, completedAt: iso(start) });
    expect(corrected.exercises[0]!.sets[1]).toMatchObject({ reps: 8, rir: null });
  });

  it("tiene i valori nei limiti della specifica", () => {
    const session = begin();
    const set = (values: Parameters<typeof updateSet>[3]) => updateSet(session, bench, 0, values).exercises[0]!.sets[0]!;
    expect(set({ reps: 0 })).toMatchObject({ reps: 1 });
    expect(set({ reps: 250 })).toMatchObject({ reps: 100 });
    expect(set({ weightKg: -3 })).toMatchObject({ weightKg: 0 });
    expect(set({ weightKg: 22.456 })).toMatchObject({ weightKg: 22.46 });
    expect(set({ rir: 14 })).toMatchObject({ rir: 10 });
    expect(updateSet(session, bench, 0, { reps: Number.NaN })).toBe(session);
    expect(updateSet(session, bench, 0, { reps: 8, weightKg: 40 })).toBe(session);
    expect(updateSet(session, bench, 7, { reps: 5 })).toBe(session);
  });

  it("a durata e cardio: durata e carico passano alle successive, la distanza no", () => {
    const longer = storable(updateSet(begin(), plank, 0, { durationSeconds: 45, weightKg: 5 }));
    expect(plankSets(longer).map((set) => set.durationSeconds)).toEqual([45, 45]);

    const twoWalks = addSet(begin(), walk);
    const walked = storable(updateSet(twoWalks, walk, 0, { durationSeconds: 900, distanceKm: 1.234 }));
    expect(walked.exercises[2]!.sets).toMatchObject([
      { durationSeconds: 900, distanceKm: 1.23 },
      { durationSeconds: 900, distanceKm: null },
    ]);
    expect(updateSet(walked, walk, 0, { distanceKm: null }).exercises[2]!.sets[0]).toMatchObject({ distanceKm: null });
  });

  it("dall'ultima volta si riusano ripetizioni, carico e durata, mai RIR e distanza", () => {
    let last = updateSet(begin(), bench, 0, { reps: 10, weightKg: 42.5, rir: 2 });
    last = completeSet(last, bench, start);
    const [lastBench, lastPlank, lastWalk] = completeEverything(last, start + 100_000).session.exercises as [
      SessionExercise,
      SessionExercise,
      SessionExercise,
    ];

    const values = reusableSetValues(lastBench, 0, "reps");
    expect(values).toEqual({ reps: 10, weightKg: 42.5 });
    // Come una modifica a mano: i valori passano alle serie da fare che avevano gli stessi.
    const today = storable(updateSet(begin(), bench, 0, values!));
    expect(benchSets(today)).toMatchObject([
      { reps: 10, weightKg: 42.5, rir: null },
      { reps: 10, weightKg: 42.5, rir: null },
      { reps: 10, weightKg: 42.5, rir: null },
    ]);

    expect(reusableSetValues(lastPlank, 1, "time")).toEqual({ durationSeconds: 30, weightKg: 0 });
    expect(reusableSetValues(lastWalk, 0, "cardio")).toEqual({ durationSeconds: 600 });
    // Una serie non fatta, che non esiste o di un altro tipo di misura non si riusa.
    expect(reusableSetValues(begin().exercises[0]!, 0, "reps")).toBeNull();
    expect(reusableSetValues(lastBench, 5, "reps")).toBeNull();
    expect(reusableSetValues(lastPlank, 0, "reps")).toBeNull();
  });
});

describe("timer della serie a durata", () => {
  const t = start + 10_000;

  it("conta alla rovescia, poi prosegue oltre l'obiettivo e registra la durata effettiva", () => {
    const timing = storable(startSetTimer(begin(), plank, t));
    expect(setTimerState(timing, t + 12_300)).toMatchObject({
      kind: "running",
      setIndex: 0,
      targetSeconds: 30,
      remainingSeconds: 18,
      overtimeSeconds: 0,
    });
    expect(setTimerState(timing, t + 35_000)).toMatchObject({ remainingSeconds: 0, overtimeSeconds: 5 });

    const done = storable(finishSetTimer(timing, t + 35_400));
    expect(done.exercises[1]!.sets[0]).toEqual({ number: 1, durationSeconds: 35, weightKg: 0, completedAt: iso(t + 35_400) });
    expect(done.setTimer).toBeNull();
    expect(restState(done, t + 36_400)).toMatchObject({ kind: "running", durationSeconds: 45 });
  });

  it("si può fermare prima dell'obiettivo, o annullare lasciando la serie da fare", () => {
    const timing = startSetTimer(begin(), plank, t);
    expect(finishSetTimer(timing, t + 20_000).exercises[1]!.sets[0]).toMatchObject({ durationSeconds: 20 });

    const cancelled = storable(cancelSetTimer(timing));
    expect(cancelled.setTimer).toBeNull();
    expect(cancelled.exercises[1]!.sets[0]!.completedAt).toBeNull();
  });

  it("la pausa ferma anche il timer della serie", () => {
    const timing = startSetTimer(begin(), plank, t);
    const paused = storable(pauseSession(timing, t + 10_000));
    expect(setTimerState(paused, t + 100_000)).toMatchObject({ kind: "paused", elapsedMs: 10_000, remainingSeconds: 20 });
    expect(finishSetTimer(paused, t + 100_000)).toBe(paused);

    const resumed = storable(resumeSession(paused, t + 200_000));
    expect(setTimerState(resumed, t + 205_000)).toMatchObject({ kind: "running", elapsedMs: 15_000, remainingSeconds: 15 });
  });

  it("non parte durante il recupero, per le ripetizioni o con un altro timer attivo", () => {
    const resting = completeSet(begin(), bench, t);
    expect(startSetTimer(resting, plank, t + 5000)).toBe(resting);

    const session = begin();
    expect(startSetTimer(session, bench, t)).toBe(session);

    const timing = startSetTimer(session, plank, t);
    expect(setBlock(timing, walk, t + 1000)).toBe("other-timer");
    expect(startSetTimer(timing, walk, t + 1000)).toBe(timing);
    expect(completeSet(timing, walk, t + 1000)).toBe(timing);
  });

  it("la durata registrata resta nei limiti", () => {
    const timing = startSetTimer(begin(), plank, t);
    expect(finishSetTimer(timing, t + 2 * 3_600_000).exercises[1]!.sets[0]).toMatchObject({ durationSeconds: 3600 });
    expect(finishSetTimer(timing, t + 200).exercises[1]!.sets[0]).toMatchObject({ durationSeconds: 1 });
  });

  it("cardio: dopo la serie si aggiunge la distanza; senza recupero se vale 0", () => {
    const walked = finishSetTimer(startSetTimer(begin(), walk, t), t + 605_000);
    expect(walked.exercises[2]!.sets[0]).toMatchObject({ durationSeconds: 605, distanceKm: null });
    expect(walked.restTimer).toBeNull();
    expect(storable(updateSet(walked, walk, 0, { distanceKm: 3.2 })).exercises[2]!.sets[0]).toMatchObject({
      distanceKm: 3.2,
    });
  });
});

describe("recupero: ±15 s e salta", () => {
  const resting = completeSet(begin(), bench, start);

  it("sposta la fine prevista e la durata, e finisce se non resta tempo", () => {
    expect(restState(adjustRest(resting, 15, start + 10_000), start + 10_000)).toEqual({
      kind: "running",
      remainingSeconds: 95,
      durationSeconds: 105,
    });
    expect(restState(adjustRest(resting, -15, start + 10_000), start + 10_000)).toEqual({
      kind: "running",
      remainingSeconds: 65,
      durationSeconds: 75,
    });
    expect(adjustRest(resting, -15, start + 80_000).restTimer).toBeNull();
  });

  it("in pausa cambia i secondi rimanenti", () => {
    const paused = pauseSession(resting, start + 30_000);
    expect(restState(storable(adjustRest(paused, 15, start + 40_000)), start + 50_000)).toEqual({
      kind: "paused",
      remainingSeconds: 75,
      durationSeconds: 105,
    });
  });

  it("senza recupero in corso non cambia nulla", () => {
    const session = begin();
    expect(adjustRest(session, 15, start)).toBe(session);
    expect(skipRest(session)).toBe(session);
    expect(adjustRest(resting, 15, start + 200_000)).toBe(resting);
  });

  it("un recupero finito non riparte con la pausa", () => {
    const paused = pauseSession(resting, start + 120_000);
    expect(restState(paused, start + 130_000).kind).toBe("finished");
    expect(restState(resumeSession(paused, start + 200_000), start + 200_500).kind).toBe("finished");
  });
});

describe("navigazione tra gli esercizi", () => {
  it("il prossimo da fare si cerca in avanti e poi dall'inizio", () => {
    const session = markDone(selectExercise(begin(), 2), 0);
    expect(nextPendingIndex(session)).toBe(1);
    expect(nextPendingIndex(markDone(markDone(session, 1), 2))).toBeNull();
    const skippedPlank = skipExercise(session, plank);
    expect(nextPendingIndex(skippedPlank, 2)).toBe(2);
  });

  it("la selezione resta dentro l'elenco", () => {
    const session = begin();
    expect(selectExercise(session, 9).selectedExerciseIndex).toBe(2);
    expect(selectExercise(session, -4).selectedExerciseIndex).toBe(0);
    expect(selectExercise(session, 0)).toBe(session);
    const free = createFreeSession(start);
    expect(selectExercise(free, 1)).toBe(free);
  });

  it("finito l'esercizio mostrato si passa al prossimo da fare, già durante il recupero", () => {
    const short = begin(
      makePlan("tre", [
        repsEntry("curl-manubri", 2, 10, 8, 60),
        repsEntry("dead-bug", 1, 10, 0, 30),
        repsEntry("alzate-laterali", 1, 12, 5, 30),
      ]),
    );
    const [curl, deadBug, raises] = ["s-2", "s-3", "s-4"] as const;
    const first = completeSet(short, curl, start);
    expect(first.selectedExerciseIndex).toBe(0);
    const second = storable(completeSet(first, curl, start + 100_000));
    expect(second.selectedExerciseIndex).toBe(1);
    expect(restState(second, start + 101_000)).toMatchObject({ kind: "running", durationSeconds: 60 });

    // Quelli saltati non contano, e arrivati in fondo si ricomincia dall'inizio.
    expect(completeSet(skipExercise(first, deadBug), curl, start + 100_000).selectedExerciseIndex).toBe(2);
    expect(completeSet(selectExercise(short, 2), raises, start).selectedExerciseIndex).toBe(0);
  });

  it("non cambia esercizio se era l'ultimo da fare, o se se ne sta guardando un altro", () => {
    const last = selectExercise(markDone(markDone(begin(), 0), 1), 2);
    expect(completeSet(last, walk, start).selectedExerciseIndex).toBe(2);

    const timing = startSetTimer(selectExercise(begin(), 2), walk, start);
    const elsewhere = finishSetTimer(selectExercise(timing, 0), start + 600_000);
    expect(elsewhere.exercises[2]!.sets[0]!.completedAt).not.toBeNull();
    expect(elsewhere.selectedExerciseIndex).toBe(0);
  });

  it("durante il recupero dice se l'esercizio mostrato è il prossimo", () => {
    const pair = begin(makePlan("due", [repsEntry("curl-manubri", 2, 10, 8, 60), repsEntry("dead-bug", 1, 10, 0, 30)]));
    expect(isUpNext(pair, start)).toBe(false);
    const first = completeSet(pair, "s-2", start);
    expect(isUpNext(first, start + 1000)).toBe(false);
    const moved = completeSet(first, "s-2", start + 100_000);
    expect(isUpNext(moved, start + 101_000)).toBe(true);
    expect(isUpNext(pauseSession(moved, start + 101_000), start + 500_000)).toBe(true);
    // Finito il recupero, o tornando a guardare quello di prima, non più.
    expect(isUpNext(moved, start + 200_000)).toBe(false);
    expect(isUpNext(selectExercise(moved, 0), start + 101_000)).toBe(false);
  });

  it("indica la serie che viene dopo", () => {
    expect(upcomingSet(begin())).toEqual({ exerciseIndex: 0, setIndex: 0 });
    expect(upcomingSet(completeSet(begin(), bench, start))).toEqual({ exerciseIndex: 0, setIndex: 1 });
    expect(upcomingSet(markDone(begin(), 0))).toEqual({ exerciseIndex: 1, setIndex: 0 });
    expect(upcomingSet(markDone(markDone(markDone(begin(), 0), 1), 2))).toBeNull();
  });
});

describe("modifiche al volo", () => {
  it("aggiunge una serie con i valori dell'ultima, fino a 20", () => {
    const changed = updateSet(begin(), bench, 2, { weightKg: 45, reps: 6 });
    const more = storable(addSet(changed, bench));
    expect(more.exercises[0]!.sets.at(-1)).toEqual({ number: 4, reps: 6, weightKg: 45, rir: null, completedAt: null });
    expect(countOpenSets(more)).toBe(7);

    let full = begin();
    for (let count = 0; count < 25; count += 1) {
      full = addSet(full, bench);
    }
    expect(storable(full).exercises[0]!.sets).toHaveLength(20);
  });

  it("toglie una serie da fare, rinumera le altre e ne lascia almeno una", () => {
    const fewer = storable(removeSet(begin(), bench, 1));
    expect(fewer.exercises[0]!.sets.map((set) => set.number)).toEqual([1, 2]);

    const done = completeSet(begin(), bench, start);
    expect(removeSet(done, bench, 0)).toBe(done);

    const single = begin(makePlan("uno", [repsEntry("curl-manubri", 1, 10, 8)]));
    expect(removeSet(single, "s-2", 0)).toBe(single);
  });

  it("togliere la serie col timer lo annulla; togliere un'altra lo lascia sulla sua serie", () => {
    const timing = startSetTimer(begin(), plank, start + 1000);
    expect(storable(removeSet(timing, plank, 0)).setTimer).toBeNull();
    expect(storable(removeSet(timing, plank, 1)).setTimer).toMatchObject({ entryId: plank, setIndex: 0 });
  });

  it("aggiunge esercizi con i valori dell'ultima volta o quelli predefiniti, senza doppioni", () => {
    const history = [
      concludedSession(makePlan("vecchia", [repsEntry("curl-manubri", 4, 12, 8, 60)]), "2026-12-01T10:00:00.000Z"),
    ];
    const free = createFreeSession(start, () => "libero");
    const added = storable(
      addExercises(
        free,
        ["curl-manubri", "panca-piana-bilanciere", "curl-manubri", "sconosciuto", "plank", "camminata-tapis-roulant"],
        history,
        sequentialIds("n"),
      ),
    );
    expect(added.exercises.map((exercise) => exercise.exerciseId)).toEqual([
      "curl-manubri",
      "panca-piana-bilanciere",
      "plank",
      "camminata-tapis-roulant",
    ]);
    expect(added.exercises[0]).toMatchObject({ setsTarget: 4, repsTarget: 12, weightTargetKg: 8, restSeconds: 60 });
    expect(added.exercises[1]).toMatchObject({ setsTarget: 3, repsTarget: 10, weightTargetKg: 10, restSeconds: 90 });
    expect(added.exercises[2]).toMatchObject({ setsTarget: 3, durationTargetSeconds: 30, weightTargetKg: 0, restSeconds: 60 });
    expect(added.exercises[3]).toMatchObject({ setsTarget: 1, durationTargetSeconds: 1200, restSeconds: 0 });
    expect(added.selectedExerciseIndex).toBe(0);
    expect(addExercises(added, ["curl-manubri"], history)).toBe(added);
  });

  it("dopo l'aggiunta resta sull'esercizio in corso, oppure passa al primo aggiunto", () => {
    expect(addExercises(begin(), ["curl-manubri"], []).selectedExerciseIndex).toBe(0);
    expect(addExercises(markDone(begin(), 0), ["curl-manubri"], []).selectedExerciseIndex).toBe(3);
  });

  it("sostituisce solo un esercizio senza serie completate", () => {
    const session = begin();
    const replaced = storable(replaceExercise(session, bench, "curl-manubri", [], () => "nuovo"));
    expect(replaced.exercises[0]).toMatchObject({ id: "nuovo", exerciseId: "curl-manubri" });
    expect(replaced.exercises).toHaveLength(3);

    const started = completeSet(session, bench, start);
    expect(replaceExercise(started, bench, "curl-manubri", [])).toBe(started);
    expect(replaceExercise(session, bench, "plank", [])).toBe(session);
    expect(replaceExercise(session, bench, "sconosciuto", [])).toBe(session);

    const timing = startSetTimer(session, plank, start);
    expect(replaceExercise(timing, plank, "dead-bug", []).setTimer).toBeNull();
  });

  it("saltare un esercizio lo lascia come non eseguito e passa al prossimo", () => {
    const session = begin();
    const skipped = storable(skipExercise(session, bench));
    expect(skipped.exercises[0]!.skipped).toBe(true);
    expect(skipped.selectedExerciseIndex).toBe(1);
    expect(skipExercise(skipped, bench)).toBe(skipped);
    expect(skipExercise(session, plank).selectedExerciseIndex).toBe(0);
    expect(unskipExercise(skipped, bench).exercises[0]!.skipped).toBe(false);
    expect(unskipExercise(session, bench)).toBe(session);

    const timing = startSetTimer(session, plank, start);
    expect(skipExercise(timing, plank).setTimer).toBeNull();
  });

  it("togliere un esercizio aggiorna la selezione e il timer", () => {
    const session = selectExercise(begin(), 2);
    expect(storable(removeExercise(session, bench))).toMatchObject({ selectedExerciseIndex: 1 });
    expect(removeExercise(session, walk).selectedExerciseIndex).toBe(1);
    expect(removeExercise(session, "nessuno")).toBe(session);

    const empty = removeExercise(removeExercise(removeExercise(session, bench), plank), walk);
    expect(storable(empty)).toMatchObject({ exercises: [], selectedExerciseIndex: 0 });

    const timing = startSetTimer(begin(), plank, start);
    expect(removeExercise(timing, plank).setTimer).toBeNull();
  });

  it("le note restano nei limiti", () => {
    const session = begin();
    const long = "x".repeat(600);
    expect(storable(setSessionNote(session, long)).note).toHaveLength(500);
    expect(storable(setExerciseNote(session, bench, long)).exercises[0]!.note).toHaveLength(300);
    expect(setSessionNote(session, "")).toBe(session);
    expect(setExerciseNote(session, "nessuno", "ciao")).toBe(session);
  });
});

describe("conclusione", () => {
  it("senza serie completate non si salva nulla", () => {
    const session = begin();
    expect(finishCheck(session)).toEqual({ kind: "empty" });
    expect(finishSession(session, start + 1000)).toBeNull();
  });

  it("con serie mancanti è parziale; il tempo esclude le pause", () => {
    const one = completeSet(begin(), bench, start + 60_000);
    expect(finishCheck(one)).toEqual({ kind: "partial", missingSets: 5 });
    const resumed = resumeSession(pauseSession(one, start + 120_000), start + 300_000);
    const ended = finishSession(resumed, start + 330_000)!;
    expect(ended).toMatchObject({
      status: "partial",
      endedAt: iso(start + 330_000),
      elapsedSeconds: 150,
      runningSince: null,
      pausedAt: null,
      restTimer: null,
      setTimer: null,
      completionPercent: 17,
    });
    expect(() => parseSession(structuredClone(ended), "Sessione")).not.toThrow();
  });

  it("con tutte le serie fatte è completata al 100%", () => {
    const { session, now } = completeEverything(begin(), start);
    expect(finishCheck(session)).toEqual({ kind: "complete" });
    expect(finishSession(session, now)).toMatchObject({ status: "completed", completionPercent: 100 });
  });

  it("le serie di un esercizio saltato contano come mancanti", () => {
    const { session, now } = completeEverything(removeExercise(begin(), walk), start);
    const withWalk = addExercises(session, ["camminata-tapis-roulant"], [], () => "camminata");
    const ended = finishSession(skipExercise(withWalk, "camminata"), now)!;
    expect(ended).toMatchObject({ status: "partial", completionPercent: 83 });
  });

  it("il riepilogo ha volume e nuovi record", () => {
    const history = [
      concludedSession(makePlan("vecchia", [repsEntry("panca-piana-bilanciere", 3, 8, 37.5)]), "2026-12-06T10:00:00.000Z"),
    ];
    const { session, now } = completeEverything(begin(), start);
    const summary = summarizeSession(finishSession(session, now)!, history);
    expect(summary).toMatchObject({ completedSets: 6, plannedSets: 6, volumeKg: 960 });
    expect(summary.records).toEqual([
      expect.objectContaining({ exerciseId: "panca-piana-bilanciere", weightKg: 40, previousWeightKg: 37.5 }),
    ]);
  });
});

describe("salvare l'allenamento come scheda", () => {
  function freeWorkout(): Session {
    let session = addExercises(
      createFreeSession(start, () => "libero"),
      ["panca-piana-bilanciere", "plank", "camminata-tapis-roulant", "curl-manubri"],
      [],
      sequentialIds("n"),
    );
    let now = start + 60_000;
    session = completeSet(session, "n-1", now);
    session = updateSet(session, "n-1", 1, { weightKg: 42.5, reps: 6 });
    now += 600_000;
    session = completeSet(session, "n-1", now);
    now += 600_000;
    session = finishSetTimer(startSetTimer(session, "n-2", now), now + 50_000);
    now += 600_000;
    return finishSetTimer(startSetTimer(session, "n-3", now), now + 30_000);
  }

  it("tiene gli esercizi fatti, con le serie completate e i valori dell'ultima", () => {
    const created = planFromSession(freeWorkout(), "  Spinta del sabato  ", "chest", sequentialIds("p"))!;
    expect(created).toEqual({
      id: "p-4",
      name: "Spinta del sabato",
      description: "",
      category: "chest",
      exercises: [
        { id: "p-1", exerciseId: "panca-piana-bilanciere", measure: "reps", sets: 2, reps: 6, weightKg: 42.5, restSeconds: 90 },
        { id: "p-2", exerciseId: "plank", measure: "time", sets: 1, durationSeconds: 50, weightKg: 0, restSeconds: 60 },
        { id: "p-3", exerciseId: "camminata-tapis-roulant", measure: "cardio", sets: 1, durationSeconds: 60, restSeconds: 0 },
      ],
    });
    expect(() => parsePlan(structuredClone(created), "Scheda")).not.toThrow();
  });

  it("propone un nome dai gruppi più allenati e lo usa se il nome è vuoto", () => {
    const session = freeWorkout();
    expect(suggestPlanName(session)).toBe("Petto e addome");
    expect(planFromSession(session, "   ", "generic")!.name).toBe("Petto e addome");
    expect(planFromSession(session, "a".repeat(80), "generic")!.name).toHaveLength(60);
    expect(suggestPlanName(createFreeSession(start))).toBe("Nuova scheda");
  });

  it("propone la categoria con più serie, oppure full body da tre categorie in su", () => {
    expect(suggestPlanCategory(freeWorkout())).toBe("full-body");
    const chestAndArms = addExercises(createFreeSession(start), ["panca-piana-bilanciere", "curl-manubri"], [], sequentialIds("c"));
    let session = completeSet(chestAndArms, "c-1", start);
    session = completeSet(skipRest(session), "c-1", start + 1000);
    session = completeSet(skipRest(session), "c-2", start + 2000);
    expect(suggestPlanCategory(session)).toBe("chest");
    expect(suggestPlanCategory(chestAndArms)).toBe("generic");
  });

  it("senza serie completate non c'è scheda", () => {
    const untouched = addExercises(createFreeSession(start), ["curl-manubri"], []);
    expect(planFromSession(untouched, "Prova", "arms")).toBeNull();
  });
});
