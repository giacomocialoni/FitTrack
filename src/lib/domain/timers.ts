/**
 * Timer dell'allenamento in corso (specifica §4 e §5.3). Si basano su orari assoluti:
 * restano esatti con lo schermo bloccato, l'app in background o dopo una ricarica.
 */
import type { Session } from "./types";

function exactElapsed(session: Session, now: number): number {
  const sinceResume =
    session.status === "running" && session.runningSince !== null ? Math.max(0, now - session.runningSince) : 0;
  return session.elapsedSeconds + sinceResume / 1000;
}

/** Secondi trascorsi, pause escluse. */
export function elapsedSeconds(session: Session, now: number): number {
  return Math.floor(exactElapsed(session, now));
}

export type RestState =
  | { kind: "none" }
  | { kind: "running" | "paused"; remainingSeconds: number; durationSeconds: number }
  | { kind: "finished"; durationSeconds: number };

/**
 * Stato del recupero. Finito resta "finito" finché non si prosegue (§6.6):
 * il timer viene chiuso solo con un'azione dell'utente.
 */
export function restState(session: Session, now: number): RestState {
  const timer = session.restTimer;
  if (!timer || timer.completed) {
    return { kind: "none" };
  }
  const { durationSeconds } = timer;
  let remaining: number;
  let kind: "running" | "paused";
  if (session.status === "paused" || timer.endsAt === null) {
    kind = "paused";
    remaining = Math.ceil(timer.remainingSeconds ?? 0);
  } else {
    kind = "running";
    remaining = Math.ceil((timer.endsAt - now) / 1000);
  }
  return remaining > 0 ? { kind, remainingSeconds: remaining, durationSeconds } : { kind: "finished", durationSeconds };
}

/** Quota di recupero ancora da fare, da 1 (appena partito) a 0. */
export function restFraction(state: RestState): number {
  if (state.kind === "none" || state.kind === "finished") {
    return 0;
  }
  return Math.min(1, state.remainingSeconds / state.durationSeconds);
}

/** Mette in pausa: tempo trascorso e recupero si fermano dove sono. */
export function pauseSession(session: Session, now: number): Session {
  if (session.status !== "running") {
    return session;
  }
  const timer = session.restTimer;
  return {
    ...session,
    status: "paused",
    elapsedSeconds: exactElapsed(session, now),
    runningSince: null,
    pausedAt: new Date(now).toISOString(),
    restTimer:
      timer && !timer.completed && timer.endsAt !== null
        ? { ...timer, endsAt: null, remainingSeconds: Math.max(0, (timer.endsAt - now) / 1000) }
        : timer,
  };
}

/** Riprende da dove si era fermato. */
export function resumeSession(session: Session, now: number): Session {
  if (session.status !== "paused") {
    return session;
  }
  const timer = session.restTimer;
  return {
    ...session,
    status: "running",
    runningSince: now,
    pausedAt: null,
    restTimer:
      timer && !timer.completed && timer.remainingSeconds !== null
        ? { ...timer, endsAt: now + timer.remainingSeconds * 1000, remainingSeconds: null }
        : timer,
  };
}

/** Avvia un recupero; con l'allenamento in pausa parte fermo. */
export function startRest(session: Session, durationSeconds: number, now: number): Session {
  const running = session.status === "running";
  return {
    ...session,
    restTimer: {
      durationSeconds,
      endsAt: running ? now + durationSeconds * 1000 : null,
      remainingSeconds: running ? null : durationSeconds,
      completed: false,
    },
  };
}
