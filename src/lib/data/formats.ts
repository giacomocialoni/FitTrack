/**
 * File di FitTrack (specifica §8): backup completo, file di schede e catalogo per l'AI.
 *
 * Si leggono i formati della v1 e della v2; si scrive sempre la v2.
 * Nei file le schede non riportano il tipo di misura: lo dà il catalogo.
 */
import { exerciseCatalog, startingWeightKg } from "../domain/catalog";
import { toDateKey } from "../domain/dates";
import {
  type AppData,
  type BodyWeightEntry,
  type Exercise,
  type MeasureType,
  type Plan,
  type PlanCategory,
  type PlanExercise,
  type Session,
  type StoredPreferences,
  defaultPlanCategory,
  limits,
  planCategories,
  planCategoryLabels,
} from "../domain/types";
import {
  ValidationError,
  isRecord,
  parseActiveSession,
  parseBodyWeightList,
  parseCreatineDates,
  parsePlanList,
  parseSessionList,
  parseStoredPreferences,
} from "../domain/validation";
import type { ImportPayload } from "./merge";
import {
  convertV1BackupPreferences,
  convertV1BodyWeight,
  convertV1Creatine,
  convertV1Plans,
  convertV1SessionState,
} from "./v1";

export const fileFormats = {
  backup: "fittrack-backup",
  plans: "fittrack-workout-plans",
  catalog: "fittrack-exercise-catalog",
} as const;

/** Versione dei file scritti dalla v2. */
export const fileVersion = 2;

/** Il file non si può importare. Il messaggio dice cosa non va e dove. */
export class ImportError extends Error {
  override name = "ImportError";
}

// --- Schede nei file ------------------------------------------------------

export type ExternalPlanExercise =
  | { id: string; exerciseId: string; sets: number; reps: number; weightKg: number; restSeconds: number }
  | { id: string; exerciseId: string; sets: number; durationSeconds: number; weightKg: number; restSeconds: number }
  | { id: string; exerciseId: string; sets: number; durationSeconds: number; restSeconds: number };

export interface ExternalPlan {
  id: string;
  name: string;
  description: string;
  category: PlanCategory;
  exercises: ExternalPlanExercise[];
}

function toExternalEntry(entry: PlanExercise): ExternalPlanExercise {
  const { id, exerciseId, sets, restSeconds } = entry;
  switch (entry.measure) {
    case "reps":
      return { id, exerciseId, sets, reps: entry.reps, weightKg: entry.weightKg, restSeconds };
    case "time":
      return { id, exerciseId, sets, durationSeconds: entry.durationSeconds, weightKg: entry.weightKg, restSeconds };
    case "cardio":
      return { id, exerciseId, sets, durationSeconds: entry.durationSeconds, restSeconds };
  }
}

export function toExternalPlan(plan: Plan): ExternalPlan {
  return {
    id: plan.id,
    name: plan.name,
    description: plan.description,
    category: plan.category,
    exercises: plan.exercises.map(toExternalEntry),
  };
}

// --- Esportazione ---------------------------------------------------------

export interface BackupFile {
  format: typeof fileFormats.backup;
  version: typeof fileVersion;
  exportedAt: string;
  plans: ExternalPlan[];
  activeSession: Session | null;
  sessions: Session[];
  bodyWeight: BodyWeightEntry[];
  creatine: string[];
  preferences: StoredPreferences;
}

export interface PlansFile {
  format: typeof fileFormats.plans;
  version: typeof fileVersion;
  exportedAt?: string;
  plans: ExternalPlan[];
}

export function createBackup(data: AppData, now = new Date()): BackupFile {
  // La data dell'ultimo backup riguarda questo dispositivo: non viaggia col file.
  const preferences = { ...data.preferences };
  delete preferences.lastBackupAt;
  return {
    format: fileFormats.backup,
    version: fileVersion,
    exportedAt: now.toISOString(),
    plans: data.plans.map(toExternalPlan),
    activeSession: data.activeSession,
    sessions: data.sessions,
    bodyWeight: data.bodyWeight,
    creatine: data.creatine,
    preferences,
  };
}

export function createPlansFile(plans: readonly Plan[], now = new Date()): PlansFile {
  return {
    format: fileFormats.plans,
    version: fileVersion,
    exportedAt: now.toISOString(),
    plans: plans.map(toExternalPlan),
  };
}

export interface CatalogExercise {
  id: string;
  name: string;
  group: string;
  measure: MeasureType;
  /** Solo per `reps` e `time`. */
  suggestedStartingWeightKg?: number;
  primaryMuscle: string;
  secondaryMuscles: readonly string[];
  equipment: readonly string[];
  description: string;
  technique: readonly string[];
  commonMistakes: readonly string[];
  note?: string;
}

function toCatalogExercise(exercise: Exercise): CatalogExercise {
  return {
    id: exercise.id,
    name: exercise.name,
    group: exercise.group,
    measure: exercise.measure,
    ...(exercise.measure === "cardio" ? {} : { suggestedStartingWeightKg: startingWeightKg(exercise) }),
    primaryMuscle: exercise.primaryMuscle,
    secondaryMuscles: exercise.secondaryMuscles,
    equipment: exercise.equipment,
    description: exercise.description,
    technique: exercise.technique,
    commonMistakes: exercise.commonMistakes,
    ...(exercise.note === undefined ? {} : { note: exercise.note }),
  };
}

/** Esempio completo e importabile, con un esercizio per ogni tipo di misura. */
const examplePlansFile: PlansFile = {
  format: fileFormats.plans,
  version: fileVersion,
  plans: [
    {
      id: "scheda-esempio",
      name: "Full body",
      description: "",
      category: "full-body",
      exercises: [
        {
          id: "esercizio-esempio-1",
          exerciseId: "distensioni-manubri-panca-piana",
          sets: 3,
          reps: 10,
          weightKg: 2,
          restSeconds: 90,
        },
        { id: "esercizio-esempio-2", exerciseId: "plank", sets: 3, durationSeconds: 30, weightKg: 0, restSeconds: 60 },
        {
          id: "esercizio-esempio-3",
          exerciseId: "camminata-tapis-roulant",
          sets: 1,
          durationSeconds: 1200,
          restSeconds: 0,
        },
      ],
    },
  ],
};

function planImportGuide() {
  const { planDuration } = limits;
  return {
    format: fileFormats.plans,
    version: fileVersion,
    aiPrompt:
      "Crea una o più schede FitTrack usando questo catalogo. Restituisci solo un JSON valido nel formato " +
      `dell'esempio, con format "${fileFormats.plans}" e version ${fileVersion}. Per exerciseId usa ` +
      "esclusivamente gli id presenti in exercises; non inventare né modificare gli id e non ripetere lo stesso " +
      "esercizio nella stessa scheda. Ogni esercizio ha un tipo di misura (measure): per \"reps\" indica serie, " +
      "ripetizioni e carico in kg; per \"time\" serie, durata in secondi e carico in kg (0 a corpo libero); per " +
      "\"cardio\" serie e durata in secondi, senza carico. Per il carico puoi partire da " +
      "suggestedStartingWeightKg. Rispetta i limiti indicati in fields.",
    fields: {
      plan: {
        id: "Stringa univoca per la scheda.",
        name: `Nome obbligatorio, massimo ${limits.planName} caratteri.`,
        description: `Stringa, massimo ${limits.planDescription} caratteri; usa una stringa vuota se non serve.`,
        category: `Facoltativa; uno degli id in availableCategories (predefinita: ${defaultPlanCategory}).`,
        exercises: "Almeno un esercizio.",
      },
      exercise: {
        id: "Stringa univoca all'interno della scheda.",
        exerciseId: "Deve corrispondere esattamente a uno degli id in exercises[].id.",
        sets: `Intero da ${limits.sets.min} a ${limits.sets.max}.`,
        reps: `Solo per measure "reps": intero da ${limits.reps.min} a ${limits.reps.max}.`,
        durationSeconds:
          `Solo per measure "time" (intero da ${planDuration.time.min} a ${planDuration.time.max}) ` +
          `e "cardio" (intero da ${planDuration.cardio.min} a ${planDuration.cardio.max}).`,
        weightKg: `Per measure "reps" e "time": numero da ${limits.weightKg.min} a ${limits.weightKg.max}. Non usarlo per "cardio".`,
        restSeconds: `Intero da ${limits.restSeconds.min} a ${limits.restSeconds.max}.`,
      },
    },
    availableCategories: planCategories.map((id) => ({ id, name: planCategoryLabels[id] })),
    example: examplePlansFile,
  };
}

export function createCatalogExport(now = new Date()) {
  return {
    format: fileFormats.catalog,
    version: fileVersion,
    exportedAt: now.toISOString(),
    exercises: exerciseCatalog.map(toCatalogExercise),
    planImportGuide: planImportGuide(),
  };
}

export function backupFileName(now = new Date()): string {
  return `fittrack-backup-${toDateKey(now)}.json`;
}

export const plansFileName = "fittrack-schede.json";
export const catalogFileName = "fittrack-catalogo-esercizi.json";

export function toJsonText(data: unknown): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

// --- Importazione ---------------------------------------------------------

const unrecognizedFormat = "Formato non riconosciuto. Scegli un backup di FitTrack o un file di schede.";

/** Legge il testo di un file da importare. Lancia ImportError se non si può importare. */
export function parseImportText(text: string): ImportPayload {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch (error) {
    throw new ImportError("Il file non è un JSON valido: controlla di aver scelto il file giusto.", {
      cause: error,
    });
  }
  return parseImportData(data);
}

export function parseImportData(data: unknown): ImportPayload {
  try {
    return readFile(data);
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new ImportError(error.message, { cause: error });
    }
    throw error;
  }
}

function emptyPayload(kind: ImportPayload["kind"]): ImportPayload {
  return {
    kind,
    plans: [],
    sessions: [],
    activeSession: null,
    bodyWeight: [],
    creatine: [],
    preferences: {},
    converted: 0,
  };
}

function readFile(data: unknown): ImportPayload {
  if (!isRecord(data)) {
    throw new ImportError(unrecognizedFormat);
  }
  const { format, version } = data;
  if (format === fileFormats.catalog) {
    throw new ImportError(
      "Questo è il catalogo degli esercizi e non contiene schede. Dallo a un'AI insieme ai tuoi obiettivi, " +
        "poi importa la scheda che ti restituisce.",
    );
  }
  if (format !== fileFormats.backup && format !== fileFormats.plans) {
    throw new ImportError(unrecognizedFormat);
  }
  if (Number.isInteger(version) && (version as number) > fileVersion) {
    throw new ImportError("Questo file viene da una versione più recente di FitTrack: aggiorna l'app e riprova.");
  }
  if (version !== 1 && version !== 2) {
    throw new ImportError(unrecognizedFormat);
  }

  const counter = { converted: 0 };
  if (format === fileFormats.plans) {
    const plans = version === 1 ? convertV1Plans(data.plans, counter) : parsePlanList(data.plans);
    return { ...emptyPayload("plans"), plans, converted: counter.converted };
  }
  if (version === 1) {
    // I check-in di recupero (`recovery`) non esistono più: si ignorano senza controllarli.
    const plans = convertV1Plans(data.plans, counter);
    const { sessions, activeSession } = convertV1SessionState(data.sessions, counter);
    return {
      kind: "backup",
      plans,
      sessions,
      activeSession,
      bodyWeight: convertV1BodyWeight(data.bodyWeight),
      creatine: data.creatine === undefined ? [] : convertV1Creatine(data.creatine),
      preferences: convertV1BackupPreferences(data.preferences),
      converted: counter.converted,
    };
  }
  return {
    kind: "backup",
    plans: parsePlanList(data.plans),
    sessions: parseSessionList(data.sessions),
    activeSession: parseActiveSession(data.activeSession),
    bodyWeight: parseBodyWeightList(data.bodyWeight),
    creatine: data.creatine === undefined ? [] : parseCreatineDates(data.creatine),
    preferences: parseStoredPreferences(data.preferences),
    converted: 0,
  };
}
