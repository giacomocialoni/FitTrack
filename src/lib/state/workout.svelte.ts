/**
 * Allenamento in corso: applica le azioni (domain/workout.ts) alla sessione attiva e le
 * salva subito, una alla volta (specifica §2). Si occupa anche di quello che c'è attorno:
 * messaggi di contesto con "Annulla", avviso di fine recupero, riepilogo finale.
 */
import { createSessionFromPlan } from "../domain/plans";
import { pauseSession, resumeSession } from "../domain/timers";
import type { Plan, PlanCategory, Session } from "../domain/types";
import {
  addExercises,
  addSet,
  adjustRest,
  cancelSetTimer,
  completeSet,
  countOpenSets,
  createFreeSession,
  finishSession,
  isExerciseDone,
  nextPendingIndex,
  openSetIndex,
  planFromSession,
  removeExercise,
  removeSet,
  replaceExercise,
  selectExercise,
  type SetValues,
  setExerciseNote,
  setSessionNote,
  skipExercise,
  skipRest,
  startSetTimer,
  summarizeSession,
  unskipExercise,
  updateSet,
  type WorkoutSummary,
} from "../domain/workout";
import { showToast, type ToastAction, type ToastOptions } from "../ui/toast.svelte";
import { playAlert, prepareSound } from "./alerts";
import { type AppState, app } from "./app.svelte";

export type StartResult = "started" | "busy" | "empty" | "failed";

/** La serie appena completata: serve, per esempio, a chiedere la distanza a fine serie cardio. */
export interface CompletedSet {
  entryId: string;
  setIndex: number;
}

/** I messaggi dell'allenamento in corso spariscono quando se ne chiude la schermata. */
export const sessionToastScope = "session";

/**
 * Conferme frequenti (serie registrata, esercizio saltato…): piccole, per non coprire la
 * serie dopo, e un po' più brevi. «Annulla» resta per qualche secondo (§6.6).
 */
function quietToast(action: ToastAction, tone: ToastOptions["tone"] = "neutral"): ToastOptions {
  return { action, tone, compact: true, scope: sessionToastScope, durationMs: 4000 };
}

/**
 * L'avviso suona solo se il traguardo è appena passato. Dopo una ricarica, o al ritorno
 * dal background, uno passato da un po' resta solo visivo (specifica §4).
 */
const alertWindowMs = 3000;

export interface WorkoutOptions {
  now?: () => number;
  alert?: () => void;
}

type Update = (session: Session, now: number) => Session;

export class WorkoutController {
  /** Riepilogo dell'ultimo allenamento concluso, finché non lo si chiude. */
  summary = $state.raw<WorkoutSummary | null>(null);
  /** Scheda creata dal riepilogo. */
  savedPlan = $state.raw<Plan | null>(null);

  #app: AppState;
  #now: () => number;
  #alert: () => void;
  #alertedRestEnd: number | null = null;
  #alertedTimer: string | null = null;

  constructor(appState: AppState, options: WorkoutOptions = {}) {
    this.#app = appState;
    this.#now = options.now ?? (() => Date.now());
    this.#alert = options.alert ?? playAlert;
  }

  get session(): Session | null {
    return this.#app.data.activeSession;
  }

  // --- Avvio -------------------------------------------------------------------

  /** Avvia da una scheda. Se c'è già un allenamento attivo non ne avvia un altro (§6.6). */
  async startFromPlan(plan: Plan): Promise<StartResult> {
    if (this.session) {
      return "busy";
    }
    if (plan.exercises.length === 0) {
      return "empty";
    }
    return this.#start(createSessionFromPlan(plan, this.#now()));
  }

  async startFree(): Promise<StartResult> {
    if (this.session) {
      return "busy";
    }
    return this.#start(createFreeSession(this.#now()));
  }

  async #start(session: Session): Promise<StartResult> {
    prepareSound();
    this.summary = null;
    this.savedPlan = null;
    return (await this.#app.setActiveSession(session)) ? "started" : "failed";
  }

  // --- Durante -----------------------------------------------------------------

  pause(): Promise<boolean> {
    return this.#apply(pauseSession);
  }

  resume(): Promise<boolean> {
    prepareSound();
    return this.#apply(resumeSession);
  }

  select(index: number): Promise<boolean> {
    return this.#apply((session) => selectExercise(session, index));
  }

  /** Al prossimo esercizio non completato e non saltato, ricominciando dall'inizio se serve. */
  goToNextPending(): Promise<boolean> {
    return this.#apply((session) => {
      const index = nextPendingIndex(session);
      return index === null ? session : selectExercise(session, index);
    });
  }

  /** Completa la prima serie da fare dell'esercizio (o quella col timer) e lo dice, con "Annulla". */
  async completeSet(entryId: string): Promise<CompletedSet | null> {
    prepareSound();
    const before = this.session;
    const exercise = before?.exercises.find((item) => item.id === entryId);
    if (!before || !exercise) {
      return null;
    }
    const setIndex = openSetIndex(exercise);
    const after = completeSet(before, entryId, this.#now());
    if (after === before || !(await this.#app.setActiveSession(after))) {
      return null;
    }
    const done = after.exercises.find((item) => item.id === entryId);
    const action = this.#undo(before, after);
    if (countOpenSets(after) === 0) {
      // L'invito a terminare resta grande: è il prossimo passo.
      showToast("Tutte le serie completate: termina l'allenamento per salvarlo.", {
        tone: "success",
        action,
        scope: sessionToastScope,
      });
    } else if (done && isExerciseDone(done)) {
      showToast(`Esercizio completato: ${done.exerciseName}.`, quietToast(action, "success"));
    } else {
      showToast(`Serie ${setIndex + 1} registrata.`, quietToast(action));
    }
    return { entryId, setIndex };
  }

  startSetTimer(entryId: string): Promise<boolean> {
    prepareSound();
    return this.#apply((session, now) => startSetTimer(session, entryId, now));
  }

  /** Ferma il timer della serie e la completa con la durata effettiva. */
  finishSetTimer(): Promise<CompletedSet | null> {
    const timer = this.session?.setTimer;
    return timer ? this.completeSet(timer.entryId) : Promise.resolve(null);
  }

  cancelSetTimer(): Promise<boolean> {
    return this.#apply(cancelSetTimer);
  }

  adjustRest(deltaSeconds: number): Promise<boolean> {
    prepareSound();
    return this.#apply((session, now) => adjustRest(session, deltaSeconds, now));
  }

  skipRest(): Promise<boolean> {
    return this.#apply(skipRest);
  }

  updateSet(entryId: string, setIndex: number, values: SetValues): Promise<boolean> {
    return this.#apply((session) => updateSet(session, entryId, setIndex, values));
  }

  addSet(entryId: string): Promise<boolean> {
    return this.#apply((session) => addSet(session, entryId));
  }

  removeSet(entryId: string, setIndex: number): Promise<boolean> {
    return this.#apply((session) => removeSet(session, entryId, setIndex));
  }

  addExercises(exerciseIds: readonly string[]): Promise<boolean> {
    return this.#apply((session) => addExercises(session, exerciseIds, this.#app.data.sessions));
  }

  replaceExercise(entryId: string, exerciseId: string): Promise<boolean> {
    return this.#apply((session) => replaceExercise(session, entryId, exerciseId, this.#app.data.sessions));
  }

  skipExercise(entryId: string): Promise<boolean> {
    return this.#applyWithUndo((session) => skipExercise(session, entryId), (before) => {
      const name = before.exercises.find((item) => item.id === entryId)?.exerciseName ?? "";
      return `Esercizio saltato: ${name}.`;
    });
  }

  unskipExercise(entryId: string): Promise<boolean> {
    return this.#apply((session) => unskipExercise(session, entryId));
  }

  removeExercise(entryId: string): Promise<boolean> {
    return this.#applyWithUndo((session) => removeExercise(session, entryId), (before) => {
      const name = before.exercises.find((item) => item.id === entryId)?.exerciseName ?? "";
      return `Esercizio tolto: ${name}.`;
    });
  }

  setSessionNote(note: string): Promise<boolean> {
    return this.#apply((session) => setSessionNote(session, note));
  }

  setExerciseNote(entryId: string, note: string): Promise<boolean> {
    return this.#apply((session) => setExerciseNote(session, entryId, note));
  }

  // --- Fine ----------------------------------------------------------------------

  /** Scarta l'allenamento: non viene salvato nulla (la conferma la chiede chi chiama). */
  async discard(): Promise<boolean> {
    return this.session ? this.#app.setActiveSession(null) : false;
  }

  /**
   * Conclude e salva nello storico, poi prepara il riepilogo. Null se non c'è nessuna
   * serie completata (allora si propone di scartare) o se il salvataggio non riesce.
   */
  async finish(): Promise<WorkoutSummary | null> {
    const session = this.session;
    const ended = session ? finishSession(session, this.#now()) : null;
    if (!ended) {
      return null;
    }
    // Il riepilogo arriva insieme alla chiusura dell'allenamento, senza schermate vuote in mezzo.
    this.savedPlan = null;
    this.summary = summarizeSession(ended, this.#app.data.sessions);
    if (!(await this.#app.concludeActiveSession(ended))) {
      this.summary = null;
      return null;
    }
    return this.summary;
  }

  /** Salva l'allenamento appena concluso come nuova scheda (§6.6). */
  async saveAsPlan(name: string, category: PlanCategory): Promise<Plan | null> {
    const summary = this.summary;
    const plan = summary && !this.savedPlan ? planFromSession(summary.session, name, category) : null;
    if (!plan || !(await this.#app.savePlans([...this.#app.data.plans, plan]))) {
      return null;
    }
    this.savedPlan = plan;
    return plan;
  }

  closeSummary(): void {
    this.summary = null;
    this.savedPlan = null;
  }

  // --- Avvisi --------------------------------------------------------------------

  /**
   * Da chiamare a ogni battito dell'orologio mentre c'è un allenamento: a fine recupero
   * e a fine serie a tempo suona l'avviso, una volta sola, se attivo nelle preferenze.
   */
  watch(now: number): void {
    const session = this.session;
    if (!session) {
      return;
    }
    const rest = session.restTimer;
    if (
      session.status === "running" &&
      rest &&
      !rest.completed &&
      rest.endsAt !== null &&
      this.#alertedRestEnd !== rest.endsAt &&
      this.#justPassed(rest.endsAt, now)
    ) {
      this.#alertedRestEnd = rest.endsAt;
      this.#ring();
    }

    const timer = session.setTimer;
    if (!timer) {
      this.#alertedTimer = null;
      return;
    }
    if (session.status !== "running" || timer.runningSince === null) {
      return;
    }
    const key = `${timer.entryId}:${timer.setIndex}`;
    const endsAt = timer.runningSince + timer.targetSeconds * 1000 - timer.elapsedMs;
    if (this.#alertedTimer !== key && this.#justPassed(endsAt, now)) {
      this.#alertedTimer = key;
      this.#ring();
    }
  }

  #justPassed(at: number, now: number): boolean {
    return now >= at && now - at < alertWindowMs;
  }

  #ring(): void {
    if (this.#app.preferences.restAlert) {
      this.#alert();
    }
  }

  // --- Applicare le azioni ---------------------------------------------------------

  async #apply(update: Update): Promise<boolean> {
    const session = this.session;
    if (!session) {
      return false;
    }
    const next = update(session, this.#now());
    return next === session ? false : this.#app.setActiveSession(next);
  }

  async #applyWithUndo(update: Update, message: (before: Session) => string): Promise<boolean> {
    const before = this.session;
    if (!before) {
      return false;
    }
    const after = update(before, this.#now());
    if (after === before || !(await this.#app.setActiveSession(after))) {
      return false;
    }
    showToast(message(before), quietToast(this.#undo(before, after)));
    return true;
  }

  /** "Annulla" rimette la sessione di prima, solo se nel frattempo non è cambiato nulla. */
  #undo(before: Session, after: Session): ToastAction {
    return {
      label: "Annulla",
      run: () => {
        if (this.#app.data.activeSession === after) {
          void this.#app.setActiveSession(before);
        }
      },
    };
  }
}

export const workout = new WorkoutController(app);
