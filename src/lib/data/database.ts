/**
 * Archivio IndexedDB.
 *
 * - `sessions`: sessioni concluse, una per record.
 * - `bodyWeight`: misure di peso, una per record.
 * - `kv`: schede (in ordine), allenamento attivo, creatina, preferenze e stato
 *   della migrazione dalla v1.
 *
 * Gli ordinamenti si fanno in memoria confrontando gli istanti: le stringhe ISO
 * con fusi diversi non si ordinano correttamente come testo.
 */
import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { BodyWeightEntry, Session } from "../domain/types";

export const databaseName = "fittrack";
const databaseVersion = 1;

export type KvKey = "plans" | "activeSession" | "creatine" | "preferences" | "migrationV1";

export interface FitTrackSchema extends DBSchema {
  sessions: { key: string; value: Session };
  bodyWeight: { key: string; value: BodyWeightEntry };
  kv: { key: KvKey; value: unknown };
}

export type Database = IDBPDatabase<FitTrackSchema>;

export const allStores = ["sessions", "bodyWeight", "kv"] as const;

/** Archivio non disponibile o salvataggio non riuscito. I dati precedenti restano intatti. */
export class StorageError extends Error {
  override name = "StorageError";
}

export interface OpenOptions {
  /** Un'altra scheda del browser sta aggiornando l'archivio: questa connessione va chiusa. */
  onVersionChange?: () => void;
  /**
   * Il browser ha chiuso la connessione da solo (su iPhone può succedere con l'app in
   * background): per continuare va riaperta.
   */
  onTerminated?: () => void;
}

export async function openDatabase(name = databaseName, options: OpenOptions = {}): Promise<Database> {
  if (typeof indexedDB === "undefined") {
    throw new StorageError("Questo browser non permette di salvare i dati sul dispositivo.");
  }
  try {
    const db = await openDB<FitTrackSchema>(name, databaseVersion, {
      upgrade(database, oldVersion) {
        if (oldVersion < 1) {
          database.createObjectStore("sessions", { keyPath: "id" });
          database.createObjectStore("bodyWeight", { keyPath: "id" });
          database.createObjectStore("kv");
        }
      },
      blocking() {
        db.close();
        options.onVersionChange?.();
      },
      terminated() {
        options.onTerminated?.();
      },
    });
    return db;
  } catch (error) {
    throw new StorageError("Non riesco ad aprire l'archivio dei dati sul dispositivo.", { cause: error });
  }
}

/**
 * Chiede che i dati non vengano cancellati dal browser per fare spazio.
 * Restituisce vero se l'archivio è (o diventa) persistente.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    const storage = globalThis.navigator?.storage;
    if (!storage?.persist) {
      return false;
    }
    if (await storage.persisted?.()) {
      return true;
    }
    return await storage.persist();
  } catch {
    return false;
  }
}
