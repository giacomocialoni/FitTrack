/**
 * Migrazione dalla v1 (specifica §8.5).
 *
 * La v2 è pubblicata allo stesso indirizzo della v1, quindi al primo avvio trova i dati
 * della v1 nelle chiavi `fittrack.*` di localStorage. Li converte e li unisce all'archivio
 * come un'importazione, in un'unica transazione, senza cancellare gli originali.
 *
 * Un'impronta dei dati letti evita di ripetere il lavoro a ogni avvio. Se i dati della v1
 * cambiano (per esempio per una vecchia scheda del browser rimasta aperta) si uniscono
 * solo gli elementi nuovi: quelli già migrati e poi eliminati nella v2 non ricompaiono.
 */
import { type StoredPreferences, limits } from "../domain/types";
import { ValidationError, isIntegerInRange, isRecord, parseRestDays } from "../domain/validation";
import type { Database } from "./database";
import type { ImportPayload, ImportSummary, MergeResult } from "./merge";
import { applyImport, readMigrationRecord } from "./repository";
import { convertV1BodyWeight, convertV1Creatine, convertV1Plans, convertV1SessionState } from "./v1";

/** Chiavi della v1 che si migrano. Check-in e preferenze di stile si ignorano. */
export const v1StorageKeys = {
  plans: "fittrack.workoutPlans",
  sessions: "fittrack.workoutSessions",
  bodyWeight: "fittrack.bodyWeightEntries",
  creatine: "fittrack.creatineLog",
  weeklyGoal: "fittrack.weeklyGoal",
  restDays: "fittrack.restDays",
  restAlert: "fittrack.restAlert",
  colorMode: "fittrack.colorMode",
} as const;

type V1Key = keyof typeof v1StorageKeys;
type RawValues = Record<V1Key, string | null>;

/** Basta la lettura: così gli originali non si possono toccare. */
export interface KeyValueReader {
  getItem(key: string): string | null;
}

export interface MigrationCounts {
  plans: number;
  sessions: number;
  bodyWeight: number;
  creatine: number;
  activeSession: boolean;
}

/** Elementi della v1 già proposti all'archivio nelle migrazioni precedenti. */
interface MigratedIds {
  plans: string[];
  sessions: string[];
  bodyWeight: string[];
  creatine: string[];
}

export interface MigrationRecord {
  fingerprint: string;
  migratedAt: string;
  counts: MigrationCounts;
  ids: MigratedIds;
}

export type MigrationOutcome =
  | { kind: "none" }
  | { kind: "unchanged" }
  | { kind: "done"; counts: MigrationCounts; summary: ImportSummary }
  | { kind: "failed"; error: Error };

/** Problema nei dati della v1. Gli originali restano intatti. */
export class MigrationError extends Error {
  override name = "MigrationError";
}

/** localStorage, se il browser lo permette. */
export function browserStorage(): KeyValueReader | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Impronta dei valori letti: FNV-1a a 32 bit più la lunghezza di ogni valore.
 * Serve solo a riconoscere un cambiamento e non richiede crypto.subtle, che
 * manca nelle pagine aperte in http (per esempio in rete locale durante lo sviluppo).
 */
export function fingerprint(values: readonly (string | null)[]): string {
  let hash = 0x811c9dc5;
  const mix = (code: number) => {
    hash = Math.imul(hash ^ code, 0x01000193) >>> 0;
  };
  for (const value of values) {
    // I separatori stanno fuori dall'intervallo dei caratteri (0–0xFFFF).
    mix(value === null ? 0x10001 : 0x10000);
    for (let index = 0; index < (value?.length ?? 0); index += 1) {
      mix((value as string).charCodeAt(index));
    }
  }
  const lengths = values.map((value) => (value === null ? "-" : String(value.length))).join(",");
  return `fnv1a-${hash.toString(16).padStart(8, "0")}-${lengths}`;
}

function readRawValues(storage: KeyValueReader): RawValues {
  const values = {} as RawValues;
  for (const name of Object.keys(v1StorageKeys) as V1Key[]) {
    values[name] = storage.getItem(v1StorageKeys[name]);
  }
  return values;
}

function parseJson(raw: string, label: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError(`${label}: i dati salvati non sono leggibili.`);
  }
}

/** Come nella v1, una preferenza illeggibile vale come non impostata. */
function readPreferences(raw: RawValues): StoredPreferences {
  const preferences: StoredPreferences = {};
  if (raw.colorMode === "dark" || raw.colorMode === "light" || raw.colorMode === "system") {
    preferences.appearance = raw.colorMode;
  }
  if (raw.weeklyGoal !== null) {
    const goal = Number(raw.weeklyGoal);
    if (isIntegerInRange(goal, limits.weeklyGoal.min, limits.weeklyGoal.max)) {
      preferences.weeklyGoal = goal;
    }
  }
  if (raw.restAlert === "true" || raw.restAlert === "false") {
    preferences.restAlert = raw.restAlert === "true";
  }
  if (raw.restDays !== null) {
    try {
      const state: unknown = JSON.parse(raw.restDays);
      if (isRecord(state) && state.version === 1) {
        preferences.restDays = parseRestDays(state.days, "Giorni di riposo");
      }
    } catch {
      // Ignorata.
    }
  }
  return preferences;
}

function convertStorage(raw: RawValues): { payload: ImportPayload; counts: MigrationCounts } {
  const counter = { converted: 0 };
  const plans = raw.plans === null ? [] : convertV1Plans(parseJson(raw.plans, "Schede"), counter);
  const { sessions, activeSession } =
    raw.sessions === null
      ? { sessions: [], activeSession: null }
      : convertV1SessionState(parseJson(raw.sessions, "Storico"), counter);
  const bodyWeight = raw.bodyWeight === null ? [] : convertV1BodyWeight(parseJson(raw.bodyWeight, "Peso corporeo"));
  const creatine = raw.creatine === null ? [] : convertV1Creatine(parseJson(raw.creatine, "Creatina"));
  return {
    payload: {
      kind: "backup",
      plans,
      sessions,
      activeSession,
      bodyWeight,
      creatine,
      preferences: readPreferences(raw),
      converted: counter.converted,
    },
    counts: {
      plans: plans.length,
      sessions: sessions.length,
      bodyWeight: bodyWeight.length,
      creatine: creatine.length,
      activeSession: activeSession !== null,
    },
  };
}

function idsOf(payload: ImportPayload): MigratedIds {
  return {
    plans: payload.plans.map((plan) => plan.id),
    sessions: [...payload.sessions, ...(payload.activeSession ? [payload.activeSession] : [])].map(
      (session) => session.id,
    ),
    bodyWeight: payload.bodyWeight.map((entry) => entry.id),
    creatine: [...payload.creatine],
  };
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function previousIds(record: unknown): MigratedIds {
  const ids = isRecord(record) && isRecord(record.ids) ? record.ids : {};
  return {
    plans: stringList(ids.plans),
    sessions: stringList(ids.sessions),
    bodyWeight: stringList(ids.bodyWeight),
    creatine: stringList(ids.creatine),
  };
}

/** Toglie gli elementi già proposti in una migrazione precedente. */
function onlyNew(payload: ImportPayload, previous: MigratedIds): ImportPayload {
  const plans = new Set(previous.plans);
  const sessions = new Set(previous.sessions);
  const weights = new Set(previous.bodyWeight);
  const dates = new Set(previous.creatine);
  const active = payload.activeSession;
  return {
    ...payload,
    plans: payload.plans.filter((plan) => !plans.has(plan.id)),
    sessions: payload.sessions.filter((session) => !sessions.has(session.id)),
    activeSession: active && !sessions.has(active.id) ? active : null,
    bodyWeight: payload.bodyWeight.filter((entry) => !weights.has(entry.id)),
    creatine: payload.creatine.filter((date) => !dates.has(date)),
  };
}

/** Ogni elemento da migrare deve trovarsi nell'archivio risultante, altrimenti non si salva nulla. */
function verifyMigrated(payload: ImportPayload, result: MergeResult): void {
  const check = (label: string, expected: readonly string[], actual: readonly string[]) => {
    const present = new Set(actual);
    const missing = expected.filter((id) => !present.has(id)).length;
    if (missing > 0) {
      const what = missing === 1 ? "manca un elemento" : `mancano ${missing} elementi`;
      throw new ValidationError(`${label}: dopo la conversione ${what}.`);
    }
  };
  const { data } = result;
  check("Schede", payload.plans.map((plan) => plan.id), data.plans.map((plan) => plan.id));
  check("Storico", payload.sessions.map((session) => session.id), data.sessions.map((session) => session.id));
  check("Peso corporeo", payload.bodyWeight.map((entry) => entry.id), data.bodyWeight.map((entry) => entry.id));
  check("Creatina", payload.creatine, data.creatine);
}

/**
 * Migra i dati della v1, se ci sono e se sono cambiati dall'ultima volta.
 * Non lancia errori: un problema torna come `{ kind: "failed" }` e non scrive nulla.
 */
export async function migrateFromV1(
  db: Database,
  storage: KeyValueReader | null,
  now = new Date(),
): Promise<MigrationOutcome> {
  try {
    if (!storage) {
      return { kind: "none" };
    }
    const raw = readRawValues(storage);
    const values = Object.values(raw);
    if (values.every((value) => value === null)) {
      return { kind: "none" };
    }
    const print = fingerprint(values);
    const record = await readMigrationRecord(db);
    if (isRecord(record) && record.fingerprint === print) {
      return { kind: "unchanged" };
    }

    const { payload, counts } = convertStorage(raw);
    const previous = previousIds(record);
    const fresh = onlyNew(payload, previous);
    const allIds = idsOf(payload);
    const migrationRecord: MigrationRecord = {
      fingerprint: print,
      migratedAt: now.toISOString(),
      counts,
      ids: {
        plans: [...new Set([...previous.plans, ...allIds.plans])],
        sessions: [...new Set([...previous.sessions, ...allIds.sessions])],
        bodyWeight: [...new Set([...previous.bodyWeight, ...allIds.bodyWeight])],
        creatine: [...new Set([...previous.creatine, ...allIds.creatine])],
      },
    };
    const result = await applyImport(db, fresh, {
      verify: (merge) => verifyMigrated(fresh, merge),
      migrationRecord,
    });
    return { kind: "done", counts, summary: result.summary };
  } catch (error) {
    if (error instanceof ValidationError) {
      return {
        kind: "failed",
        error: new MigrationError(
          `Non riesco a recuperare i dati della versione precedente, che restano intatti. ${error.message}`,
          { cause: error },
        ),
      };
    }
    return { kind: "failed", error: error instanceof Error ? error : new Error(String(error)) };
  }
}
