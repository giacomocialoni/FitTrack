/**
 * Modello dei dati della v2 (specifica §5).
 *
 * Gli istanti sono stringhe ISO 8601, i giorni di calendario stringhe AAAA-MM-GG
 * nel fuso locale. I timer usano millisecondi dall'epoca (Date.now()).
 */

export const muscleGroups = [
  "Petto",
  "Schiena",
  "Spalle",
  "Bicipiti",
  "Tricipiti",
  "Addome",
  "Quadricipiti",
  "Femorali",
  "Glutei",
  "Polpacci",
  "Condizionamento",
] as const;
export type MuscleGroup = (typeof muscleGroups)[number];

/** `reps`: ripetizioni e carico. `time`: durata e carico facoltativo. `cardio`: durata e distanza. */
export const measureTypes = ["reps", "time", "cardio"] as const;
export type MeasureType = (typeof measureTypes)[number];

export const planCategories = [
  "chest",
  "back",
  "shoulders",
  "arms",
  "core",
  "legs",
  "full-body",
  "cardio",
  "generic",
] as const;
export type PlanCategory = (typeof planCategories)[number];
export const defaultPlanCategory: PlanCategory = "generic";

export const planCategoryLabels: Record<PlanCategory, string> = {
  chest: "Petto",
  back: "Schiena",
  shoulders: "Spalle",
  arms: "Braccia",
  core: "Addome",
  legs: "Gambe",
  "full-body": "Full body",
  cardio: "Cardio",
  generic: "Generica",
};

/** Limiti dei valori (specifica §5). */
export const limits = {
  planName: 60,
  planDescription: 240,
  sets: { min: 1, max: 20 },
  reps: { min: 1, max: 100 },
  weightKg: { min: 0, max: 500 },
  restSeconds: { min: 0, max: 3600 },
  /** Durata obiettivo per serie, nelle schede. */
  planDuration: { time: { min: 5, max: 3600 }, cardio: { min: 60, max: 10_800 } },
  /** Durata di una serie eseguita, e obiettivo nelle sessioni. */
  setDuration: { time: { min: 1, max: 3600 }, cardio: { min: 1, max: 10_800 } },
  distanceKm: { min: 0, max: 100 },
  rir: { min: 0, max: 10 },
  sessionNote: 500,
  exerciseNote: 300,
  /** Misura inserita dall'utente; i dati salvati accettano qualunque peso tra 0 (escluso) e 500. */
  bodyWeightKg: { min: 1, max: 500 },
  weeklyGoal: { min: 1, max: 7 },
} as const;

export interface Exercise {
  id: string;
  name: string;
  group: MuscleGroup;
  measure: MeasureType;
  primaryMuscle: string;
  secondaryMuscles: readonly string[];
  equipment: readonly string[];
  /** Due pose (inizio e picco) oppure una sola. Percorsi relativi alla radice dell'app. */
  images: readonly [string] | readonly [string, string];
  description: string;
  technique: readonly string[];
  commonMistakes: readonly string[];
  /** Avvertenze di sicurezza o differenze tra l'immagine e il movimento richiesto. */
  note?: string;
}

// --- Schede ---------------------------------------------------------------

interface PlanExerciseBase {
  /** Univoco all'interno della scheda. */
  id: string;
  exerciseId: string;
  sets: number;
  restSeconds: number;
}

export interface RepsPlanExercise extends PlanExerciseBase {
  measure: "reps";
  reps: number;
  weightKg: number;
}

export interface TimePlanExercise extends PlanExerciseBase {
  measure: "time";
  durationSeconds: number;
  weightKg: number;
}

export interface CardioPlanExercise extends PlanExerciseBase {
  measure: "cardio";
  durationSeconds: number;
}

export type PlanExercise = RepsPlanExercise | TimePlanExercise | CardioPlanExercise;

export interface Plan {
  id: string;
  name: string;
  description: string;
  category: PlanCategory;
  exercises: PlanExercise[];
}

// --- Sessioni -------------------------------------------------------------

export type SessionStatus = "running" | "paused" | "completed" | "partial";

export interface RestTimer {
  durationSeconds: number;
  /** Fine prevista mentre l'allenamento è in corso. */
  endsAt: number | null;
  /** Secondi rimanenti mentre l'allenamento è in pausa. */
  remainingSeconds: number | null;
  completed: boolean;
}

/** Timer della serie a durata (`time` e `cardio`). */
export interface SetTimer {
  entryId: string;
  setIndex: number;
  targetSeconds: number;
  /** Tempo accumulato prima dell'ultima ripresa. */
  elapsedMs: number;
  /** Ultima ripresa; null mentre è fermo o in pausa. */
  runningSince: number | null;
}

export interface RepsSet {
  number: number;
  reps: number;
  weightKg: number;
  rir: number | null;
  completedAt: string | null;
}

export interface TimeSet {
  number: number;
  durationSeconds: number;
  weightKg: number;
  completedAt: string | null;
}

export interface CardioSet {
  number: number;
  durationSeconds: number;
  distanceKm: number | null;
  completedAt: string | null;
}

export type SessionSet = RepsSet | TimeSet | CardioSet;

interface SessionExerciseBase {
  /** Univoco all'interno della sessione. */
  id: string;
  exerciseId: string;
  /** Copiati all'avvio: lo storico resta leggibile anche se il catalogo cambia. */
  exerciseName: string;
  group: string;
  /** Serie previste quando l'esercizio è entrato nella sessione. */
  setsTarget: number;
  restSeconds: number;
  skipped: boolean;
  note: string;
}

export interface RepsSessionExercise extends SessionExerciseBase {
  measure: "reps";
  repsTarget: number;
  weightTargetKg: number;
  sets: RepsSet[];
}

export interface TimeSessionExercise extends SessionExerciseBase {
  measure: "time";
  durationTargetSeconds: number;
  weightTargetKg: number;
  sets: TimeSet[];
}

export interface CardioSessionExercise extends SessionExerciseBase {
  measure: "cardio";
  durationTargetSeconds: number;
  sets: CardioSet[];
}

export type SessionExercise = RepsSessionExercise | TimeSessionExercise | CardioSessionExercise;

export const freeWorkoutName = "Allenamento libero";

export interface Session {
  id: string;
  /** null per un allenamento libero. */
  planId: string | null;
  planName: string;
  planCategory: PlanCategory;
  startedAt: string;
  endedAt: string | null;
  /** Tempo trascorso fino all'ultima pausa, pause escluse. */
  elapsedSeconds: number;
  runningSince: number | null;
  pausedAt: string | null;
  status: SessionStatus;
  selectedExerciseIndex: number;
  restTimer: RestTimer | null;
  setTimer: SetTimer | null;
  note: string;
  exercises: SessionExercise[];
  /** Salvata alla conclusione; null mentre l'allenamento è attivo. */
  completionPercent: number | null;
}

// --- Altri dati -----------------------------------------------------------

export interface BodyWeightEntry {
  id: string;
  measuredAt: string;
  weightKg: number;
}

export type Appearance = "light" | "dark" | "system";

export interface Preferences {
  appearance: Appearance;
  weeklyGoal: number;
  /** Giorni della settimana con i numeri di Date.getDay(): 0 = domenica … 6 = sabato. */
  restDays: number[];
  restAlert: boolean;
  keepScreenOn: boolean;
  lastBackupAt: string | null;
}

/** Solo le preferenze impostate esplicitamente: le altre usano i valori predefiniti. */
export type StoredPreferences = Partial<Preferences>;

export const defaultPreferences: Readonly<Preferences> = {
  appearance: "dark",
  weeklyGoal: 3,
  restDays: [],
  restAlert: true,
  keepScreenOn: true,
  lastBackupAt: null,
};

export function resolvePreferences(stored: StoredPreferences): Preferences {
  return { ...defaultPreferences, ...stored, restDays: [...(stored.restDays ?? [])] };
}

/** Tutti i dati dell'app, come li legge l'archivio. */
export interface AppData {
  /** Nell'ordine scelto dall'utente. */
  plans: Plan[];
  /** Sessioni concluse, dalla meno recente. */
  sessions: Session[];
  activeSession: Session | null;
  /** Dalla meno recente. */
  bodyWeight: BodyWeightEntry[];
  /** Giorni di calendario, in ordine. */
  creatine: string[];
  preferences: StoredPreferences;
}

export function emptyAppData(): AppData {
  return {
    plans: [],
    sessions: [],
    activeSession: null,
    bodyWeight: [],
    creatine: [],
    preferences: {},
  };
}
