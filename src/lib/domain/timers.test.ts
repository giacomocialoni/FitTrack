import { describe, expect, it } from "vitest";
import { makePlan, repsEntry } from "../../../tests/builders";
import { createSessionFromPlan } from "./plans";
import {
  elapsedSeconds,
  pauseSession,
  restFraction,
  restState,
  resumeSession,
  sessionProgress,
  startRest,
} from "./timers";
import type { Session } from "./types";

const start = Date.parse("2026-12-13T18:00:00+01:00");

function session(overrides: Partial<Session> = {}): Session {
  const base = createSessionFromPlan(makePlan("p", [repsEntry("plank", 3, 10, 0)]), start, () => "id");
  return { ...base, ...overrides };
}

describe("tempo trascorso", () => {
  it("conta dall'ultima ripresa, più il tempo accumulato prima", () => {
    const running = session({ elapsedSeconds: 120, runningSince: start, status: "running" });
    expect(elapsedSeconds(running, start + 65_400)).toBe(185);
  });

  it("in pausa resta fermo", () => {
    const paused = session({ elapsedSeconds: 300, runningSince: null, status: "paused" });
    expect(elapsedSeconds(paused, start + 999_000)).toBe(300);
  });

  it("non va mai indietro se l'orologio del telefono è indietro", () => {
    const running = session({ elapsedSeconds: 10, runningSince: start, status: "running" });
    expect(elapsedSeconds(running, start - 5000)).toBe(10);
  });
});

describe("recupero", () => {
  const timer = { durationSeconds: 90, endsAt: start + 90_000, remainingSeconds: null, completed: false };

  it("conta alla rovescia fino alla fine prevista", () => {
    const state = restState(session({ restTimer: timer }), start + 30_200);
    expect(state).toEqual({ kind: "running", remainingSeconds: 60, durationSeconds: 90 });
    expect(restFraction(state)).toBeCloseTo(60 / 90);
  });

  it("finito resta finito finché non si prosegue", () => {
    expect(restState(session({ restTimer: timer }), start + 95_000)).toEqual({ kind: "finished", durationSeconds: 90 });
    expect(restState(session({ restTimer: { ...timer, completed: true } }), start)).toEqual({ kind: "none" });
  });

  it("in pausa usa i secondi rimanenti salvati", () => {
    const paused = session({
      status: "paused",
      runningSince: null,
      restTimer: { durationSeconds: 90, endsAt: null, remainingSeconds: 42, completed: false },
    });
    expect(restState(paused, start + 999_000)).toEqual({ kind: "paused", remainingSeconds: 42, durationSeconds: 90 });
  });

  it("senza recupero non c'è nulla da mostrare", () => {
    expect(restState(session(), start)).toEqual({ kind: "none" });
    expect(restFraction({ kind: "none" })).toBe(0);
  });
});

describe("pausa e ripresa", () => {
  it("in pausa il tempo e il recupero si fermano, alla ripresa ripartono da lì", () => {
    const running = startRest(session(), 90, start + 60_000);
    const paused = pauseSession(running, start + 100_500);
    expect(paused.status).toBe("paused");
    expect(paused.pausedAt).toBe(new Date(start + 100_500).toISOString());
    expect(elapsedSeconds(paused, start + 999_000)).toBe(100);
    expect(restState(paused, start + 999_000)).toEqual({ kind: "paused", remainingSeconds: 50, durationSeconds: 90 });

    const resumed = resumeSession(paused, start + 400_000);
    expect(resumed.status).toBe("running");
    expect(resumed.pausedAt).toBeNull();
    expect(elapsedSeconds(resumed, start + 410_000)).toBe(110);
    expect(restState(resumed, start + 410_000)).toEqual({ kind: "running", remainingSeconds: 40, durationSeconds: 90 });
  });

  it("non cambia nulla se è già nello stato richiesto", () => {
    const running = session();
    expect(resumeSession(running, start)).toBe(running);
    const paused = pauseSession(running, start + 5000);
    expect(pauseSession(paused, start + 9000)).toBe(paused);
  });

  it("un recupero avviato in pausa parte fermo", () => {
    const paused = pauseSession(session(), start + 5000);
    expect(restState(startRest(paused, 60, start + 6000), start + 999_000)).toEqual({
      kind: "paused",
      remainingSeconds: 60,
      durationSeconds: 60,
    });
  });
});

describe("avanzamento fuori dalla schermata dell'allenamento", () => {
  it("durante il recupero dice quanto ne resta", () => {
    const restTimer = { durationSeconds: 90, endsAt: start + 90_000, remainingSeconds: null, completed: false };
    expect(sessionProgress(session({ restTimer }), start + 30_000)).toBeCloseTo(60 / 90);
  });

  it("durante una serie a tempo dice quanto ne è passato, fino al traguardo", () => {
    const setTimer = { entryId: "id", setIndex: 0, targetSeconds: 60, elapsedMs: 0, runningSince: start };
    expect(sessionProgress(session({ setTimer }), start + 15_000)).toBeCloseTo(0.25);
    expect(sessionProgress(session({ setTimer }), start + 90_000)).toBe(1);
  });

  it("senza recupero né serie a tempo non mostra nulla", () => {
    expect(sessionProgress(session(), start)).toBeNull();
    const restTimer = { durationSeconds: 90, endsAt: start + 90_000, remainingSeconds: null, completed: false };
    expect(sessionProgress(session({ restTimer }), start + 95_000)).toBeNull();
  });
});
