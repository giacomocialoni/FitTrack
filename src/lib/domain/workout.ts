/**
 * Azioni dell'allenamento in corso (specifica §6.6).
 *
 * Funzioni pure: ricevono la sessione e ne restituiscono una nuova, senza toccare quella
 * di partenza. Un'azione non ammessa in quel momento restituisce la stessa sessione, così
 * chi chiama sa che non c'è nulla da salvare.
 */
import { getExercise } from "./catalog";
import { createId } from "./ids";
import { clampDecimal, clampInteger } from "./numbers";
import { proposedPlanExercise, toSessionExercise, truncateText } from "./plans";
import {
  completionPercent,
  countCompletedSets,
  countPlannedSets,
  findNewRecords,
  isSetCompleted,
  type NewRecord,
  sessionVolume,
} from "./sessions";
import { elapsedSeconds, restState, startRest } from "./timers";
import {
  type CardioSet,
  defaultPlanCategory,
  freeWorkoutName,
  limits,
  type MuscleGroup,
  type Plan,
  type PlanCategory,
  type PlanExercise,
  type RepsSet,
  type SetTimer,
  type Session,
  type SessionExercise,
  type SessionSet,
  type TimeSet,
} from "./types";

// --- Valori ammessi ---------------------------------------------------------

function clampSetDuration(measure: "time" | "cardio", seconds: number): number {
  const range = limits.setDuration[measure];
  return clampInteger(seconds, range.min, range.max);
}

function isNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

// --- Domande sulla sessione -------------------------------------------------

/** Prima serie non completata: l'unica che si può completare (§6.6). -1 se sono tutte fatte. */
export function openSetIndex(exercise: SessionExercise): number {
  return exercise.sets.findIndex((set) => !isSetCompleted(set));
}

export function isExerciseDone(exercise: SessionExercise): boolean {
  return exercise.sets.every(isSetCompleted);
}

/** Da fare: non saltato e con almeno una serie ancora da completare. */
export function isExercisePending(exercise: SessionExercise): boolean {
  return !exercise.skipped && !isExerciseDone(exercise);
}

/** Serie ancora da fare: quelle non completate degli esercizi non saltati. */
export function countOpenSets(session: Session): number {
  let open = 0;
  for (const exercise of session.exercises) {
    if (!exercise.skipped) {
      open += exercise.sets.filter((set) => !isSetCompleted(set)).length;
    }
  }
  return open;
}

/**
 * Prossimo esercizio da fare (§6.6): cerca in avanti da quello indicato e, arrivato in
 * fondo, ricomincia dall'inizio. Null se non ne resta nessuno.
 */
export function nextPendingIndex(session: Session, from = session.selectedExerciseIndex): number | null {
  const count = session.exercises.length;
  for (let step = 1; step <= count; step += 1) {
    const index = (((from + step) % count) + count) % count;
    const exercise = session.exercises[index];
    if (exercise && isExercisePending(exercise)) {
      return index;
    }
  }
  return null;
}

/** La serie che viene dopo: nell'esercizio selezionato, altrimenti nel prossimo da fare. */
export function upcomingSet(session: Session): { exerciseIndex: number; setIndex: number } | null {
  const selected = session.exercises[session.selectedExerciseIndex];
  const exerciseIndex =
    selected && isExercisePending(selected) ? session.selectedExerciseIndex : nextPendingIndex(session);
  const exercise = exerciseIndex === null ? undefined : session.exercises[exerciseIndex];
  return exercise && exerciseIndex !== null ? { exerciseIndex, setIndex: openSetIndex(exercise) } : null;
}

/**
 * Vero nel recupero tra due esercizi: quello mostrato è il prossimo, ancora da iniziare (§6.6).
 * È il momento in cui si preparano i pesi.
 */
export function isUpNext(session: Session, now: number): boolean {
  const rest = restState(session, now).kind;
  const next = upcomingSet(session);
  return (
    (rest === "running" || rest === "paused") &&
    next?.exerciseIndex === session.selectedExerciseIndex &&
    next.setIndex === 0
  );
}

/** Perché adesso non si può completare (o far partire) la serie di un esercizio. */
export type SetBlock = "missing" | "paused" | "resting" | "skipped" | "done" | "other-timer";

export function setBlock(session: Session, entryId: string, now: number): SetBlock | null {
  const exercise = session.exercises.find((item) => item.id === entryId);
  if (!exercise) {
    return "missing";
  }
  if (session.status !== "running") {
    return "paused";
  }
  const rest = restState(session, now).kind;
  if (rest === "running" || rest === "paused") {
    return "resting";
  }
  if (exercise.skipped) {
    return "skipped";
  }
  if (isExerciseDone(exercise)) {
    return "done";
  }
  if (session.setTimer && session.setTimer.entryId !== entryId) {
    return "other-timer";
  }
  return null;
}

// --- Aiuti per costruire la sessione nuova ------------------------------------

function entryIndex(session: Session, entryId: string): number {
  return session.exercises.findIndex((exercise) => exercise.id === entryId);
}

function replaceAt<T>(items: readonly T[], index: number, item: T): T[] {
  return items.map((current, position) => (position === index ? item : current));
}

/** Serie sostituite: restano del tipo giusto perché ogni modifica parte dalla serie stessa. */
function withSets(exercise: SessionExercise, sets: readonly SessionSet[]): SessionExercise {
  return { ...exercise, sets } as SessionExercise;
}

function timerElapsedMs(timer: SetTimer, now: number): number {
  return timer.elapsedMs + (timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince));
}

/** Il timer della serie non serve più se il suo esercizio cambia o esce dalla sessione. */
function dropTimerOf(session: Session, entryId: string): SetTimer | null {
  return session.setTimer?.entryId === entryId ? null : session.setTimer;
}

// --- Avvio e navigazione ------------------------------------------------------

/** Allenamento libero (§5.3): senza scheda, si parte senza esercizi. */
export function createFreeSession(now: number, newId: () => string = createId): Session {
  return {
    id: newId(),
    planId: null,
    planName: freeWorkoutName,
    planCategory: "generic",
    startedAt: new Date(now).toISOString(),
    endedAt: null,
    elapsedSeconds: 0,
    runningSince: now,
    pausedAt: null,
    status: "running",
    selectedExerciseIndex: 0,
    restTimer: null,
    setTimer: null,
    note: "",
    exercises: [],
    completionPercent: null,
  };
}

export function selectExercise(session: Session, index: number): Session {
  const count = session.exercises.length;
  if (count === 0 || !Number.isFinite(index)) {
    return session;
  }
  const selected = clampInteger(index, 0, count - 1);
  return selected === session.selectedExerciseIndex ? session : { ...session, selectedExerciseIndex: selected };
}

// --- Serie --------------------------------------------------------------------

/**
 * Completa la prima serie non completata dell'esercizio (§6.6). Se il timer della serie
 * era partito, registra la durata effettiva. Poi parte il recupero, se nella sessione
 * restano serie da fare e il recupero dell'esercizio è maggiore di 0.
 *
 * Finito l'esercizio mostrato si passa subito al prossimo da fare: già durante il recupero
 * si vede cosa preparare. Se si sta guardando un altro esercizio, si resta lì.
 */
export function completeSet(session: Session, entryId: string, now: number): Session {
  if (setBlock(session, entryId, now) !== null) {
    return session;
  }
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  if (!exercise) {
    return session;
  }
  const setIndex = openSetIndex(exercise);
  const timer = session.setTimer?.entryId === entryId ? session.setTimer : null;
  const timedSeconds =
    timer && exercise.measure !== "reps"
      ? clampSetDuration(exercise.measure, Math.round(timerElapsedMs(timer, now) / 1000))
      : null;
  const completedAt = new Date(now).toISOString();
  const sets = exercise.sets.map((set, position): SessionSet => {
    if (position !== setIndex) {
      return set;
    }
    return timedSeconds !== null && "durationSeconds" in set
      ? { ...set, durationSeconds: timedSeconds, completedAt }
      : { ...set, completedAt };
  });
  const completed = withSets(exercise, sets);
  const next: Session = {
    ...session,
    exercises: replaceAt(session.exercises, index, completed),
    setTimer: dropTimerOf(session, entryId),
    restTimer: null,
  };
  const pending =
    isExerciseDone(completed) && index === session.selectedExerciseIndex ? nextPendingIndex(next, index) : null;
  const moved = pending === null ? next : { ...next, selectedExerciseIndex: pending };
  return exercise.restSeconds > 0 && countOpenSets(moved) > 0 ? startRest(moved, exercise.restSeconds, now) : moved;
}

/** Fa partire il timer della serie a durata, dalla durata prevista per quella serie (§6.6). */
export function startSetTimer(session: Session, entryId: string, now: number): Session {
  if (session.setTimer || setBlock(session, entryId, now) !== null) {
    return session;
  }
  const exercise = session.exercises.find((item) => item.id === entryId);
  if (!exercise || exercise.measure === "reps") {
    return session;
  }
  const setIndex = openSetIndex(exercise);
  const set = exercise.sets[setIndex];
  if (!set) {
    return session;
  }
  return {
    ...session,
    restTimer: null,
    setTimer: { entryId, setIndex, targetSeconds: set.durationSeconds, elapsedMs: 0, runningSince: now },
  };
}

/** Ferma il timer della serie e la completa con la durata effettiva. */
export function finishSetTimer(session: Session, now: number): Session {
  return session.setTimer ? completeSet(session, session.setTimer.entryId, now) : session;
}

/** Annulla il timer della serie: la serie resta da fare. */
export function cancelSetTimer(session: Session): Session {
  return session.setTimer ? { ...session, setTimer: null } : session;
}

export interface SetValues {
  reps?: number;
  weightKg?: number;
  rir?: number | null;
  durationSeconds?: number;
  distanceKm?: number | null;
}

/**
 * Cambia i valori di una serie, completata (correzione) o da fare. Su una serie da
 * fare, carico, ripetizioni e durata passano anche alle serie da fare successive che
 * avevano lo stesso valore: chi alza il carico di solito lo vuole anche dopo.
 */
export function updateSet(session: Session, entryId: string, setIndex: number, values: SetValues): Session {
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  const original = exercise?.sets[setIndex];
  if (!exercise || !original) {
    return session;
  }
  const following = (set: SessionSet, position: number) =>
    !isSetCompleted(original) && position > setIndex && !isSetCompleted(set);

  let updated: SessionExercise;
  switch (exercise.measure) {
    case "reps": {
      const old = exercise.sets[setIndex] as RepsSet;
      const reps = isNumber(values.reps) ? clampInteger(values.reps, limits.reps.min, limits.reps.max) : old.reps;
      const weightKg = isNumber(values.weightKg)
        ? clampDecimal(values.weightKg, limits.weightKg.min, limits.weightKg.max)
        : old.weightKg;
      const rir =
        values.rir === undefined
          ? old.rir
          : isNumber(values.rir)
            ? clampInteger(values.rir, limits.rir.min, limits.rir.max)
            : null;
      if (reps === old.reps && weightKg === old.weightKg && rir === old.rir) {
        return session;
      }
      updated = {
        ...exercise,
        sets: exercise.sets.map((set, position) => {
          if (position === setIndex) {
            return { ...set, reps, weightKg, rir };
          }
          if (!following(set, position)) {
            return set;
          }
          return {
            ...set,
            reps: set.reps === old.reps ? reps : set.reps,
            weightKg: set.weightKg === old.weightKg ? weightKg : set.weightKg,
          };
        }),
      };
      break;
    }
    case "time": {
      const old = exercise.sets[setIndex] as TimeSet;
      const durationSeconds = isNumber(values.durationSeconds)
        ? clampSetDuration("time", values.durationSeconds)
        : old.durationSeconds;
      const weightKg = isNumber(values.weightKg)
        ? clampDecimal(values.weightKg, limits.weightKg.min, limits.weightKg.max)
        : old.weightKg;
      if (durationSeconds === old.durationSeconds && weightKg === old.weightKg) {
        return session;
      }
      updated = {
        ...exercise,
        sets: exercise.sets.map((set, position) => {
          if (position === setIndex) {
            return { ...set, durationSeconds, weightKg };
          }
          if (!following(set, position)) {
            return set;
          }
          return {
            ...set,
            durationSeconds: set.durationSeconds === old.durationSeconds ? durationSeconds : set.durationSeconds,
            weightKg: set.weightKg === old.weightKg ? weightKg : set.weightKg,
          };
        }),
      };
      break;
    }
    case "cardio": {
      const old = exercise.sets[setIndex] as CardioSet;
      const durationSeconds = isNumber(values.durationSeconds)
        ? clampSetDuration("cardio", values.durationSeconds)
        : old.durationSeconds;
      const distanceKm =
        values.distanceKm === undefined
          ? old.distanceKm
          : isNumber(values.distanceKm)
            ? clampDecimal(values.distanceKm, limits.distanceKm.min, limits.distanceKm.max)
            : null;
      if (durationSeconds === old.durationSeconds && distanceKm === old.distanceKm) {
        return session;
      }
      updated = {
        ...exercise,
        sets: exercise.sets.map((set, position) => {
          if (position === setIndex) {
            return { ...set, durationSeconds, distanceKm };
          }
          if (!following(set, position)) {
            return set;
          }
          return {
            ...set,
            durationSeconds: set.durationSeconds === old.durationSeconds ? durationSeconds : set.durationSeconds,
          };
        }),
      };
      break;
    }
  }
  return { ...session, exercises: replaceAt(session.exercises, index, updated) };
}

/**
 * I valori di una serie già fatta da riusare in una serie da fare (§6.6, «Ultima volta»):
 * ripetizioni e carico, oppure durata e carico, oppure la sola durata. RIR e distanza no:
 * si sanno solo a fine serie. Null se la serie non è completata o il tipo di misura è diverso.
 */
export function reusableSetValues(source: SessionExercise, setIndex: number, measure: SessionExercise["measure"]): SetValues | null {
  if (source.measure !== measure) {
    return null;
  }
  switch (source.measure) {
    case "reps": {
      const set = source.sets[setIndex];
      return set && isSetCompleted(set) ? { reps: set.reps, weightKg: set.weightKg } : null;
    }
    case "time": {
      const set = source.sets[setIndex];
      return set && isSetCompleted(set) ? { durationSeconds: set.durationSeconds, weightKg: set.weightKg } : null;
    }
    case "cardio": {
      const set = source.sets[setIndex];
      return set && isSetCompleted(set) ? { durationSeconds: set.durationSeconds } : null;
    }
  }
}

/** Aggiunge una serie in fondo, con i valori dell'ultima (§6.6). Al massimo 20. */
export function addSet(session: Session, entryId: string): Session {
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  if (!exercise || exercise.sets.length >= limits.sets.max) {
    return session;
  }
  const number = exercise.sets.length + 1;
  let updated: SessionExercise;
  switch (exercise.measure) {
    case "reps": {
      const last = exercise.sets.at(-1);
      const set: RepsSet = {
        number,
        reps: last?.reps ?? exercise.repsTarget,
        weightKg: last?.weightKg ?? exercise.weightTargetKg,
        rir: null,
        completedAt: null,
      };
      updated = { ...exercise, sets: [...exercise.sets, set] };
      break;
    }
    case "time": {
      const last = exercise.sets.at(-1);
      const set: TimeSet = {
        number,
        durationSeconds: last?.durationSeconds ?? exercise.durationTargetSeconds,
        weightKg: last?.weightKg ?? exercise.weightTargetKg,
        completedAt: null,
      };
      updated = { ...exercise, sets: [...exercise.sets, set] };
      break;
    }
    case "cardio": {
      const last = exercise.sets.at(-1);
      const set: CardioSet = {
        number,
        durationSeconds: last?.durationSeconds ?? exercise.durationTargetSeconds,
        distanceKm: null,
        completedAt: null,
      };
      updated = { ...exercise, sets: [...exercise.sets, set] };
      break;
    }
  }
  return { ...session, exercises: replaceAt(session.exercises, index, updated) };
}

/** Toglie una serie non completata (§6.6); ne resta sempre almeno una. */
export function removeSet(session: Session, entryId: string, setIndex: number): Session {
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  const set = exercise?.sets[setIndex];
  if (!exercise || !set || isSetCompleted(set) || exercise.sets.length <= 1) {
    return session;
  }
  const sets = exercise.sets
    .filter((_, position) => position !== setIndex)
    .map((item, position) => ({ ...item, number: position + 1 }));
  let setTimer = session.setTimer;
  if (setTimer?.entryId === entryId) {
    if (setTimer.setIndex === setIndex) {
      setTimer = null;
    } else if (setTimer.setIndex > setIndex) {
      setTimer = { ...setTimer, setIndex: setTimer.setIndex - 1 };
    }
  }
  return { ...session, exercises: replaceAt(session.exercises, index, withSets(exercise, sets)), setTimer };
}

// --- Recupero -----------------------------------------------------------------

/** ±15 s (o altri secondi interi) al recupero in corso. Se non resta più tempo, finisce lì. */
export function adjustRest(session: Session, deltaSeconds: number, now: number): Session {
  const timer = session.restTimer;
  const state = restState(session, now);
  if (!timer || (state.kind !== "running" && state.kind !== "paused") || !Number.isInteger(deltaSeconds)) {
    return session;
  }
  if (deltaSeconds === 0) {
    return session;
  }
  const durationSeconds = Math.max(1, timer.durationSeconds + deltaSeconds);
  if (state.kind === "running" && timer.endsAt !== null) {
    const endsAt = timer.endsAt + deltaSeconds * 1000;
    return endsAt <= now
      ? { ...session, restTimer: null }
      : { ...session, restTimer: { ...timer, endsAt, durationSeconds } };
  }
  const remainingSeconds = (timer.remainingSeconds ?? 0) + deltaSeconds;
  return remainingSeconds <= 0
    ? { ...session, restTimer: null }
    : { ...session, restTimer: { ...timer, remainingSeconds, durationSeconds } };
}

/** Salta il recupero, oppure chiude l'avviso di recupero finito. */
export function skipRest(session: Session): Session {
  return session.restTimer ? { ...session, restTimer: null } : session;
}

// --- Esercizi -----------------------------------------------------------------

/**
 * Aggiunge esercizi dal catalogo, in fondo, con i valori proposti (§7.11). Quelli già
 * nella sessione non si ripetono. Se l'esercizio selezionato non ha più nulla da fare,
 * passa al primo aggiunto.
 */
export function addExercises(
  session: Session,
  exerciseIds: readonly string[],
  history: readonly Session[],
  newId: () => string = createId,
): Session {
  const present = new Set(session.exercises.map((exercise) => exercise.exerciseId));
  const added: SessionExercise[] = [];
  for (const exerciseId of exerciseIds) {
    if (present.has(exerciseId) || !getExercise(exerciseId)) {
      continue;
    }
    present.add(exerciseId);
    added.push(toSessionExercise(proposedPlanExercise(exerciseId, history, exerciseId), newId()));
  }
  if (added.length === 0) {
    return session;
  }
  const current = session.exercises[session.selectedExerciseIndex];
  return {
    ...session,
    exercises: [...session.exercises, ...added],
    selectedExerciseIndex:
      current && isExercisePending(current) ? session.selectedExerciseIndex : session.exercises.length,
  };
}

/** Sostituisce un esercizio senza serie completate con un altro del catalogo (§6.6). */
export function replaceExercise(
  session: Session,
  entryId: string,
  exerciseId: string,
  history: readonly Session[],
  newId: () => string = createId,
): Session {
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  if (
    !exercise ||
    exercise.sets.some(isSetCompleted) ||
    !getExercise(exerciseId) ||
    session.exercises.some((item) => item.exerciseId === exerciseId)
  ) {
    return session;
  }
  const replacement = toSessionExercise(proposedPlanExercise(exerciseId, history, exerciseId), newId());
  return {
    ...session,
    exercises: replaceAt(session.exercises, index, replacement),
    setTimer: dropTimerOf(session, entryId),
  };
}

/** Salta un esercizio: resta come non eseguito e conta come mancante (§6.6). Si passa al prossimo da fare. */
export function skipExercise(session: Session, entryId: string): Session {
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  if (!exercise || exercise.skipped) {
    return session;
  }
  const next: Session = {
    ...session,
    exercises: replaceAt(session.exercises, index, { ...exercise, skipped: true }),
    setTimer: dropTimerOf(session, entryId),
  };
  const pending = index === session.selectedExerciseIndex ? nextPendingIndex(next, index) : null;
  return pending === null ? next : { ...next, selectedExerciseIndex: pending };
}

/** Rimette tra quelli da fare un esercizio saltato. */
export function unskipExercise(session: Session, entryId: string): Session {
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  if (!exercise?.skipped) {
    return session;
  }
  return { ...session, exercises: replaceAt(session.exercises, index, { ...exercise, skipped: false }) };
}

/** Toglie un esercizio dalla sessione: le sue serie non contano più (§7.9). */
export function removeExercise(session: Session, entryId: string): Session {
  const index = entryIndex(session, entryId);
  if (index === -1) {
    return session;
  }
  const exercises = session.exercises.filter((_, position) => position !== index);
  const selected = session.selectedExerciseIndex;
  return {
    ...session,
    exercises,
    selectedExerciseIndex:
      exercises.length === 0 ? 0 : selected > index ? selected - 1 : Math.min(selected, exercises.length - 1),
    setTimer: dropTimerOf(session, entryId),
  };
}

// --- Note -------------------------------------------------------------------

export function setSessionNote(session: Session, note: string): Session {
  const text = truncateText(note, limits.sessionNote);
  return text === session.note ? session : { ...session, note: text };
}

export function setExerciseNote(session: Session, entryId: string, note: string): Session {
  const index = entryIndex(session, entryId);
  const exercise = session.exercises[index];
  const text = truncateText(note, limits.exerciseNote);
  if (!exercise || text === exercise.note) {
    return session;
  }
  return { ...session, exercises: replaceAt(session.exercises, index, { ...exercise, note: text }) };
}

// --- Conclusione --------------------------------------------------------------

export type FinishCheck = { kind: "empty" } | { kind: "partial"; missingSets: number } | { kind: "complete" };

/** Cosa succede terminando adesso (§6.6): niente da salvare, sessione parziale o completata. */
export function finishCheck(session: Session): FinishCheck {
  const completed = countCompletedSets(session);
  if (completed === 0) {
    return { kind: "empty" };
  }
  const missingSets = countPlannedSets(session) - completed;
  return missingSets > 0 ? { kind: "partial", missingSets } : { kind: "complete" };
}

/**
 * Conclude la sessione: parziale se mancano serie, altrimenti completata, con la
 * percentuale di completamento (§7.9). Null se non c'è nessuna serie completata:
 * un allenamento così non si salva.
 */
export function finishSession(session: Session, now: number): Session | null {
  const check = finishCheck(session);
  if (check.kind === "empty") {
    return null;
  }
  return {
    ...session,
    status: check.kind === "partial" ? "partial" : "completed",
    endedAt: new Date(now).toISOString(),
    elapsedSeconds: elapsedSeconds(session, now),
    runningSince: null,
    pausedAt: null,
    restTimer: null,
    setTimer: null,
    completionPercent: completionPercent(session),
  };
}

/** Riepilogo di fine allenamento (§6.6). */
export interface WorkoutSummary {
  session: Session;
  completedSets: number;
  plannedSets: number;
  volumeKg: number;
  records: NewRecord[];
}

export function summarizeSession(session: Session, history: readonly Session[]): WorkoutSummary {
  return {
    session,
    completedSets: countCompletedSets(session),
    plannedSets: countPlannedSets(session),
    volumeKg: sessionVolume(session),
    records: findNewRecords(session, history),
  };
}

// --- Da allenamento a scheda ----------------------------------------------------

/** Nome proposto per la scheda nata da un allenamento: i due gruppi con più serie completate. */
export function suggestPlanName(session: Session): string {
  const counts = new Map<string, number>();
  for (const exercise of session.exercises) {
    const done = exercise.sets.filter(isSetCompleted).length;
    if (done > 0 && exercise.group) {
      counts.set(exercise.group, (counts.get(exercise.group) ?? 0) + done);
    }
  }
  const [first, second] = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([group]) => group);
  if (!first) {
    return "Nuova scheda";
  }
  return second ? `${first} e ${second.toLocaleLowerCase("it-IT")}` : first;
}

const categoryByGroup: Record<MuscleGroup, PlanCategory> = {
  Petto: "chest",
  Schiena: "back",
  Spalle: "shoulders",
  Bicipiti: "arms",
  Tricipiti: "arms",
  Addome: "core",
  Quadricipiti: "legs",
  Femorali: "legs",
  Glutei: "legs",
  Polpacci: "legs",
  Condizionamento: "cardio",
};

function isMuscleGroup(group: string): group is MuscleGroup {
  return Object.hasOwn(categoryByGroup, group);
}

/**
 * Categoria proposta per la stessa scheda: quella con più serie completate; "full-body"
 * se le serie toccano tre categorie o più; "generic" se non ce n'è nessuna.
 */
export function suggestPlanCategory(session: Session): PlanCategory {
  const counts = new Map<PlanCategory, number>();
  for (const exercise of session.exercises) {
    const done = exercise.sets.filter(isSetCompleted).length;
    if (done > 0 && isMuscleGroup(exercise.group)) {
      const category = categoryByGroup[exercise.group];
      counts.set(category, (counts.get(category) ?? 0) + done);
    }
  }
  if (counts.size >= 3) {
    return "full-body";
  }
  let best: PlanCategory = defaultPlanCategory;
  let bestCount = 0;
  for (const [category, count] of counts) {
    if (count > bestCount) {
      best = category;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Scheda nata da un allenamento (§6.6): gli esercizi con almeno una serie completata,
 * ciascuno con tante serie quante ne sono state completate e i valori dell'ultima.
 * Null se non c'è nessun esercizio da tenere.
 */
export function planFromSession(
  session: Session,
  name: string,
  category: PlanCategory,
  newId: () => string = createId,
): Plan | null {
  const seen = new Set<string>();
  const exercises: PlanExercise[] = [];
  const clampSets = (count: number) => clampInteger(count, limits.sets.min, limits.sets.max);
  const clampWeight = (value: number) => clampDecimal(value, limits.weightKg.min, limits.weightKg.max);

  for (const exercise of session.exercises) {
    const { exerciseId } = exercise;
    if (seen.has(exerciseId) || !getExercise(exerciseId)) {
      continue;
    }
    const restSeconds = clampInteger(exercise.restSeconds, limits.restSeconds.min, limits.restSeconds.max);
    switch (exercise.measure) {
      case "reps": {
        const done = exercise.sets.filter(isSetCompleted);
        const last = done.at(-1);
        if (!last) {
          continue;
        }
        exercises.push({
          id: newId(),
          exerciseId,
          measure: "reps",
          sets: clampSets(done.length),
          reps: clampInteger(last.reps, limits.reps.min, limits.reps.max),
          weightKg: clampWeight(last.weightKg),
          restSeconds,
        });
        break;
      }
      case "time": {
        const done = exercise.sets.filter(isSetCompleted);
        const last = done.at(-1);
        if (!last) {
          continue;
        }
        const range = limits.planDuration.time;
        exercises.push({
          id: newId(),
          exerciseId,
          measure: "time",
          sets: clampSets(done.length),
          durationSeconds: clampInteger(last.durationSeconds, range.min, range.max),
          weightKg: clampWeight(last.weightKg),
          restSeconds,
        });
        break;
      }
      case "cardio": {
        const done = exercise.sets.filter(isSetCompleted);
        const last = done.at(-1);
        if (!last) {
          continue;
        }
        const range = limits.planDuration.cardio;
        exercises.push({
          id: newId(),
          exerciseId,
          measure: "cardio",
          sets: clampSets(done.length),
          durationSeconds: clampInteger(last.durationSeconds, range.min, range.max),
          restSeconds,
        });
        break;
      }
    }
    seen.add(exerciseId);
  }
  if (exercises.length === 0) {
    return null;
  }
  const trimmed = truncateText(name.trim(), limits.planName).trim();
  return {
    id: newId(),
    name: trimmed || suggestPlanName(session),
    description: "",
    category,
    exercises,
  };
}
