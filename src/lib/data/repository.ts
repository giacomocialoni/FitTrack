/**
 * Operazioni sull'archivio. Ognuna:
 * - controlla i dati prima di scriverli, così l'archivio resta sempre leggibile;
 * - usa una sola transazione: o riesce tutta, o non cambia nulla.
 *
 * Ricevono oggetti semplici: dallo stato di Svelte si passa `$state.snapshot(...)`,
 * perché IndexedDB non sa copiare i proxy.
 */
import type { IDBPTransaction } from "idb";
import {
  ValidationError,
  isConcludedStatus,
  parseActiveSession,
  parseBodyWeightEntry,
  parseBodyWeightList,
  parseCreatineDates,
  parsePlanList,
  parseSession,
  parseSessionList,
  parseStoredPreferences,
} from "../domain/validation";
import type {
  AppData,
  BodyWeightEntry,
  Plan,
  Session,
  StoredPreferences,
} from "../domain/types";
import { type Database, type FitTrackSchema, StorageError, allStores } from "./database";
import { type ImportPayload, type MergeResult, mergeImport, sortBodyWeight, sortSessions } from "./merge";

/** I dati salvati non superano i controlli: non vanno sovrascritti. */
export class UnreadableDataError extends Error {
  override name = "UnreadableDataError";
}

type StoreName = (typeof allStores)[number];
type ReadTransaction = IDBPTransaction<FitTrackSchema, StoreName[], "readonly" | "readwrite">;
type WriteTransaction = IDBPTransaction<FitTrackSchema, StoreName[], "readwrite">;

interface RawData {
  plans: unknown;
  sessions: unknown[];
  activeSession: unknown;
  bodyWeight: unknown[];
  creatine: unknown;
  preferences: unknown;
  migrationV1: unknown;
}

async function readRaw(tx: ReadTransaction): Promise<RawData> {
  const kv = tx.objectStore("kv");
  const [sessions, bodyWeight, plans, activeSession, creatine, preferences, migrationV1] =
    await Promise.all([
      tx.objectStore("sessions").getAll(),
      tx.objectStore("bodyWeight").getAll(),
      kv.get("plans"),
      kv.get("activeSession"),
      kv.get("creatine"),
      kv.get("preferences"),
      kv.get("migrationV1"),
    ]);
  return { plans, sessions, activeSession, bodyWeight, creatine, preferences, migrationV1 };
}

function parseStored(raw: RawData): AppData {
  try {
    return {
      plans: raw.plans === undefined ? [] : parsePlanList(raw.plans),
      sessions: sortSessions(parseSessionList(raw.sessions)),
      activeSession: parseActiveSession(raw.activeSession),
      bodyWeight: sortBodyWeight(parseBodyWeightList(raw.bodyWeight)),
      creatine: raw.creatine === undefined ? [] : parseCreatineDates(raw.creatine),
      preferences: parseStoredPreferences(raw.preferences),
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      throw new UnreadableDataError(
        `I dati salvati sul dispositivo non sono leggibili e non verranno modificati. ${error.message}`,
        { cause: error },
      );
    }
    throw error;
  }
}

function toStorageError(error: unknown): Error {
  if (error instanceof ValidationError || error instanceof UnreadableDataError || error instanceof StorageError) {
    return error;
  }
  const name = error instanceof DOMException || error instanceof Error ? error.name : "";
  if (name === "QuotaExceededError") {
    return new StorageError(
      "Spazio esaurito sul dispositivo: il salvataggio non è riuscito e i dati precedenti sono intatti.",
      { cause: error },
    );
  }
  return new StorageError("Salvataggio non riuscito: i dati precedenti sono intatti.", { cause: error });
}

/**
 * Esegue `work` in una transazione di scrittura. Se `work` fallisce la transazione
 * viene annullata, quindi non resta scritto nulla.
 */
async function write<T>(db: Database, work: (tx: WriteTransaction) => Promise<T>): Promise<T> {
  let tx: WriteTransaction | undefined;
  try {
    tx = db.transaction([...allStores], "readwrite");
    let result: T;
    try {
      result = await work(tx);
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // La transazione era già chiusa.
      }
      await tx.done.catch(() => undefined);
      throw error;
    }
    await tx.done;
    return result;
  } catch (error) {
    throw toStorageError(error);
  }
}

/** Tutti i dati, controllati. Lancia UnreadableDataError se qualcosa non torna. */
async function readAll(db: Database): Promise<RawData> {
  try {
    const tx = db.transaction([...allStores], "readonly");
    const raw = await readRaw(tx);
    await tx.done;
    return raw;
  } catch (error) {
    throw new StorageError("Non riesco a leggere i dati salvati sul dispositivo.", { cause: error });
  }
}

export async function loadAll(db: Database): Promise<AppData> {
  return parseStored(await readAll(db));
}

/** Il contenuto dell'archivio così com'è, senza controlli: per esportare dati illeggibili. */
export async function dumpRaw(db: Database): Promise<Record<string, unknown>> {
  return { format: "fittrack-raw-dump", exportedAt: new Date().toISOString(), ...(await readAll(db)) };
}

export async function savePlans(db: Database, plans: Plan[]): Promise<void> {
  const checked = parsePlanList(structuredClone(plans));
  await write(db, async (tx) => {
    await tx.objectStore("kv").put(checked, "plans");
  });
}

export async function saveActiveSession(db: Database, session: Session | null): Promise<void> {
  const checked = parseActiveSession(structuredClone(session));
  await write(db, async (tx) => {
    const kv = tx.objectStore("kv");
    if (checked) {
      await kv.put(checked, "activeSession");
    } else {
      await kv.delete("activeSession");
    }
  });
}

function checkConcluded(session: Session): Session {
  const checked = parseSession(structuredClone(session), "Sessione");
  if (!isConcludedStatus(checked.status)) {
    throw new ValidationError("Sessione: non è ancora conclusa.");
  }
  return checked;
}

/** Salva la sessione conclusa nello storico e chiude l'allenamento attivo, insieme. */
export async function concludeSession(db: Database, session: Session): Promise<void> {
  const checked = checkConcluded(session);
  await write(db, async (tx) => {
    await Promise.all([
      tx.objectStore("sessions").put(checked),
      tx.objectStore("kv").delete("activeSession"),
    ]);
  });
}

/** Aggiorna una sessione dello storico, per esempio le sue note. */
export async function saveSession(db: Database, session: Session): Promise<void> {
  const checked = checkConcluded(session);
  await write(db, async (tx) => {
    await tx.objectStore("sessions").put(checked);
  });
}

export async function deleteSession(db: Database, sessionId: string): Promise<void> {
  await write(db, async (tx) => {
    await tx.objectStore("sessions").delete(sessionId);
  });
}

export async function saveBodyWeightEntry(db: Database, entry: BodyWeightEntry): Promise<void> {
  const checked = parseBodyWeightEntry(structuredClone(entry), "Misura");
  await write(db, async (tx) => {
    await tx.objectStore("bodyWeight").put(checked);
  });
}

export async function deleteBodyWeightEntry(db: Database, entryId: string): Promise<void> {
  await write(db, async (tx) => {
    await tx.objectStore("bodyWeight").delete(entryId);
  });
}

export async function saveCreatine(db: Database, dates: string[]): Promise<void> {
  const checked = parseCreatineDates([...dates]);
  await write(db, async (tx) => {
    await tx.objectStore("kv").put(checked, "creatine");
  });
}

export async function savePreferences(db: Database, preferences: StoredPreferences): Promise<void> {
  const checked = parseStoredPreferences(structuredClone(preferences));
  await write(db, async (tx) => {
    await tx.objectStore("kv").put(checked, "preferences");
  });
}

export interface ApplyImportOptions {
  /** Controllo finale prima del salvataggio: se lancia un errore, non viene scritto nulla. */
  verify?: (result: MergeResult) => void;
  /** Stato della migrazione dalla v1, salvato nella stessa transazione. */
  migrationRecord?: unknown;
}

/**
 * Unisce i dati importati a quelli presenti, in una sola transazione: se qualcosa
 * va storto non cambia nulla (§8.4).
 */
export async function applyImport(
  db: Database,
  payload: ImportPayload,
  options: ApplyImportOptions = {},
): Promise<MergeResult> {
  return write(db, async (tx) => {
    const current = parseStored(await readRaw(tx));
    const result = mergeImport(current, payload);
    options.verify?.(result);
    const kv = tx.objectStore("kv");
    const sessions = tx.objectStore("sessions");
    const bodyWeight = tx.objectStore("bodyWeight");
    const writes: Promise<unknown>[] = [];
    if (result.added.plans.length > 0) {
      writes.push(kv.put(result.data.plans, "plans"));
    }
    for (const session of result.added.sessions) {
      writes.push(sessions.put(session));
    }
    for (const entry of result.added.bodyWeight) {
      writes.push(bodyWeight.put(entry));
    }
    if (result.added.creatine.length > 0) {
      writes.push(kv.put(result.data.creatine, "creatine"));
    }
    if (result.added.activeSession) {
      writes.push(kv.put(result.added.activeSession, "activeSession"));
    }
    if (Object.keys(result.added.preferences).length > 0) {
      writes.push(kv.put(result.data.preferences, "preferences"));
    }
    if (options.migrationRecord !== undefined) {
      writes.push(kv.put(options.migrationRecord, "migrationV1"));
    }
    await Promise.all(writes);
    return result;
  });
}

/** Stato della migrazione dalla v1 salvato nell'archivio (non controllato). */
export async function readMigrationRecord(db: Database): Promise<unknown> {
  return db.get("kv", "migrationV1");
}
