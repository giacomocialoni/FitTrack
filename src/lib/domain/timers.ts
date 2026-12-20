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

/**
 * Mette in pausa: tempo trascorso, recupero e timer della serie si fermano dove sono.
 * Un recupero già finito resta finito, senza ripartire alla ripresa.
 */
export function pauseSession(session: Session, now: number): Session {
  if (session.status !== "running") {
    return session;
  }
  const rest = session.restTimer;
  const setTimer = session.setTimer;
  return {
    ...session,
    status: "paused",
    elapsedSeconds: exactElapsed(session, now),
    runningSince: null,
    pausedAt: new Date(now).toISOString(),
    restTimer:
      rest && !rest.completed && rest.endsAt !== null && rest.endsAt > now
        ? { ...rest, endsAt: null, remainingSeconds: (rest.endsAt - now) / 1000 }
        : rest,
    setTimer:
      setTimer && setTimer.runningSince !== null
        ? { ...setTimer, elapsedMs: setTimer.elapsedMs + Math.max(0, now - setTimer.runningSince), runningSince: null }
        : setTimer,
  };
}

/** Riprende da dove si era fermato. */
export function resumeSession(session: Session, now: number): Session {
  if (session.status !== "paused") {
    return session;
  }
  const rest = session.restTimer;
  return {
    ...session,
    status: "running",
    runningSince: now,
    pausedAt: null,
    restTimer:
      rest && !rest.completed && rest.remainingSeconds !== null
        ? { ...rest, endsAt: now + rest.remainingSeconds * 1000, remainingSeconds: null }
        : rest,
    setTimer: session.setTimer ? { ...session.setTimer, runningSince: now } : null,
  };
}

export type SetTimerState =
  | { kind: "none" }
  | {
      kind: "running" | "paused";
      entryId: string;
      setIndex: number;
      targetSeconds: number;
      /** Tempo di lavoro trascorso, in millisecondi. */
      elapsedMs: number;
      /** Secondi al traguardo, arrotondati per eccesso; 0 una volta raggiunto. */
      remainingSeconds: number;
      /** Secondi oltre la durata obiettivo. */
      overtimeSeconds: number;
    };

/** Stato del timer della serie a durata: conta alla rovescia, poi prosegue oltre l'obiettivo. */
export function setTimerState(session: Session, now: number): SetTimerState {
  const timer = session.setTimer;
  if (!timer) {
    return { kind: "none" };
  }
  const running = session.status === "running" && timer.runningSince !== null;
  const elapsedMs = timer.elapsedMs + (running && timer.runningSince !== null ? Math.max(0, now - timer.runningSince) : 0);
  const leftMs = timer.targetSeconds * 1000 - elapsedMs;
  return {
    kind: running ? "running" : "paused",
    entryId: timer.entryId,
    setIndex: timer.setIndex,
    targetSeconds: timer.targetSeconds,
    elapsedMs,
    remainingSeconds: leftMs > 0 ? Math.ceil(leftMs / 1000) : 0,
    overtimeSeconds: leftMs < 0 ? Math.floor(-leftMs / 1000) : 0,
  };
}

/**
 * Avanzamento mostrato fuori dalla schermata dell'allenamento (richiamo e barra delle sezioni):
 * quanto resta del recupero, da 1 a 0, oppure quanto è passato della serie a tempo, da 0 a 1.
 * Null quando non c'è né un recupero né una serie a tempo in corso.
 */
export function sessionProgress(session: Session, now: number): number | null {
  const timer = setTimerState(session, now);
  if (timer.kind !== "none") {
    return timer.targetSeconds > 0 ? Math.min(1, timer.elapsedMs / 1000 / timer.targetSeconds) : 1;
  }
  const rest = restState(session, now);
  return rest.kind === "running" || rest.kind === "paused" ? restFraction(rest) : null;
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
