/**
 * Stato dell'app: i dati in memoria e il loro salvataggio.
 * - All'avvio i dati arrivano dall'archivio, dopo l'eventuale migrazione dalla v1.
 * - Ogni modifica si salva subito, una alla volta. Se un salvataggio non riesce, i dati
 *   in memoria tornano a quelli salvati davvero e compare un avviso (specifica §2 e §9).
 * - Gli oggetti sono immutabili: ogni modifica ne crea di nuovi. Così passano
 *   all'archivio così come sono, senza copie.
 */
import { type Database, databaseName, openDatabase, requestPersistentStorage, StorageError } from "../data/database";
import { type ImportPayload, type ImportSummary, isEmptySummary, sortSessions } from "../data/merge";
import { browserStorage, type KeyValueReader, migrateFromV1, type MigrationOutcome } from "../data/migration";
import {
  applyImport,
  concludeSession,
  deleteBodyWeightEntry,
  deleteSession,
  dumpRaw,
  loadAll,
  saveActiveSession,
  saveBodyWeightEntry,
  saveCreatine,
  savePlans,
  savePreferences,
  saveSession,
  UnreadableDataError,
} from "../data/repository";
import { insertWeightEntry, removeWeightEntry } from "../domain/body-weight";
import {
  type AppData,
  type Appearance,
  type BodyWeightEntry,
  type Plan,
  type Preferences,
  resolvePreferences,
  type Session,
} from "../domain/types";
import { showToast } from "../ui/toast.svelte";

export type AppStatus =
  | { kind: "loading" }
  | { kind: "ready" }
  /** I dati salvati non superano i controlli: restano intatti e si possono esportare (§9). */
  | { kind: "unreadable"; error: Error }
  /** L'archivio non si apre: navigazione privata, spazio esaurito, browser senza IndexedDB. */
  | { kind: "unavailable"; error: Error };

/** Esito della migrazione dalla v1 da mostrare in Home. */
export type MigrationNotice = Extract<MigrationOutcome, { kind: "done" | "failed" }>;

export interface AppOptions {
  databaseName?: string;
  /** Dove leggere i dati della v1. */
  storage?: () => KeyValueReader | null;
}

type Saved<T> = { ok: true; value: T } | { ok: false };

const emptyData: AppData = {
  plans: [],
  sessions: [],
  activeSession: null,
  bodyWeight: [],
  creatine: [],
  preferences: {},
};

export function hasData(data: AppData): boolean {
  return (
    data.plans.length > 0 ||
    data.sessions.length > 0 ||
    data.activeSession !== null ||
    data.bodyWeight.length > 0 ||
    data.creatine.length > 0
  );
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export class AppState {
  status = $state.raw<AppStatus>({ kind: "loading" });
  data = $state.raw<AppData>(emptyData);
  migrationNotice = $state.raw<MigrationNotice | null>(null);
  /** Preferenze con i valori predefiniti al posto di quelle mai impostate. */
  preferences: Preferences = $derived(resolvePreferences(this.data.preferences));

  #databaseName: string;
  #storage: () => KeyValueReader | null;
  #db: Database | null = null;
  #opening: Promise<Database> | null = null;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(options: AppOptions = {}) {
    this.#databaseName = options.databaseName ?? databaseName;
    this.#storage = options.storage ?? browserStorage;
  }

  async start(): Promise<void> {
    try {
      const db = await this.#database();
      const outcome = await migrateFromV1(db, this.#storage());
      this.data = await loadAll(db);
      // Si segnala solo una migrazione che ha aggiunto qualcosa, o una non riuscita.
      this.migrationNotice =
        outcome.kind === "failed" || (outcome.kind === "done" && !isEmptySummary(outcome.summary)) ? outcome : null;
      this.status = { kind: "ready" };
      if (hasData(this.data)) {
        void requestPersistentStorage();
      }
    } catch (error) {
      this.#fail(error);
    }
  }

  dismissMigrationNotice(): void {
    this.migrationNotice = null;
  }

  async setAppearance(appearance: Appearance): Promise<boolean> {
    return this.updatePreferences({ appearance });
  }

  /** Cambia solo le preferenze indicate: le altre restano come sono. */
  async updatePreferences(changes: Partial<Preferences>): Promise<boolean> {
    const preferences = { ...this.data.preferences, ...changes };
    this.data = { ...this.data, preferences };
    return (await this.#save((db) => savePreferences(db, preferences))).ok;
  }

  /** Giorni di creatina, AAAA-MM-GG, unici e in ordine. */
  async setCreatine(creatine: string[]): Promise<boolean> {
    this.data = { ...this.data, creatine };
    return (await this.#save((db) => saveCreatine(db, creatine))).ok;
  }

  /** Aggiunge una misura del peso, o sostituisce quella con lo stesso id. */
  async saveBodyWeight(entry: BodyWeightEntry): Promise<boolean> {
    const bodyWeight = insertWeightEntry(removeWeightEntry(this.data.bodyWeight, entry.id), entry);
    this.data = { ...this.data, bodyWeight };
    return (await this.#save((db) => saveBodyWeightEntry(db, entry))).ok;
  }

  async removeBodyWeight(entryId: string): Promise<boolean> {
    this.data = { ...this.data, bodyWeight: removeWeightEntry(this.data.bodyWeight, entryId) };
    return (await this.#save((db) => deleteBodyWeightEntry(db, entryId))).ok;
  }

  /** Aggiorna una sessione dello storico (per esempio le note), o la rimette al suo posto se era stata eliminata. */
  async updateSession(session: Session): Promise<boolean> {
    const sessions = sortSessions([...this.data.sessions.filter((item) => item.id !== session.id), session]);
    this.data = { ...this.data, sessions };
    return (await this.#save((db) => saveSession(db, session))).ok;
  }

  async removeSession(sessionId: string): Promise<boolean> {
    this.data = { ...this.data, sessions: this.data.sessions.filter((session) => session.id !== sessionId) };
    return (await this.#save((db) => deleteSession(db, sessionId))).ok;
  }

  async setActiveSession(session: Session | null): Promise<boolean> {
    this.data = { ...this.data, activeSession: session };
    return (await this.#save((db) => saveActiveSession(db, session))).ok;
  }

  /** Mette la sessione conclusa nello storico e chiude l'allenamento attivo, insieme. */
  async concludeActiveSession(session: Session): Promise<boolean> {
    this.data = { ...this.data, sessions: [...this.data.sessions, session], activeSession: null };
    return (await this.#save((db) => concludeSession(db, session))).ok;
  }

  async savePlans(plans: Plan[]): Promise<boolean> {
    this.data = { ...this.data, plans };
    return (await this.#save((db) => savePlans(db, plans))).ok;
  }

  /** Unisce un backup o un file di schede ai dati presenti (§8.4). Null se non è stato salvato nulla. */
  async importPayload(payload: ImportPayload): Promise<ImportSummary | null> {
    const saved = await this.#save(async (db) => {
      const { summary } = await applyImport(db, payload);
      this.data = await loadAll(db);
      return summary;
    });
    if (!saved.ok) {
      return null;
    }
    if (hasData(this.data)) {
      void requestPersistentStorage();
    }
    return saved.value;
  }

  /** Tutto il contenuto dell'archivio così com'è, anche se illeggibile (§9). */
  async exportRaw(): Promise<Record<string, unknown>> {
    return dumpRaw(await this.#database());
  }

  /** Chiude l'archivio, per esempio prima di cancellarlo. */
  closeDatabase(): void {
    this.#db?.close();
    this.#db = null;
  }

  async #save<T>(task: (db: Database) => Promise<T>): Promise<Saved<T>> {
    const run = this.#queue.then(async () => task(await this.#database()));
    this.#queue = run.catch(() => undefined);
    try {
      return { ok: true, value: await run };
    } catch (error) {
      showToast(`Salvataggio non riuscito. ${asError(error).message}`, { tone: "danger" });
      await this.#reload();
      return { ok: false };
    }
  }

  /** Riallinea i dati in memoria a quelli effettivamente salvati. */
  async #reload(): Promise<void> {
    try {
      this.data = await loadAll(await this.#database());
    } catch (error) {
      this.#fail(error);
    }
  }

  #fail(error: unknown): void {
    this.status =
      error instanceof UnreadableDataError
        ? { kind: "unreadable", error }
        : { kind: "unavailable", error: asError(error) };
  }

  #database(): Promise<Database> {
    if (this.#db) {
      return Promise.resolve(this.#db);
    }
    this.#opening ??= openDatabase(this.#databaseName, {
      // Su iPhone il sistema può chiudere l'archivio con l'app in background: si riapre al prossimo uso.
      onTerminated: () => {
        this.#db = null;
      },
      onVersionChange: () => {
        this.#db = null;
        this.status = {
          kind: "unavailable",
          error: new StorageError("L'app è stata aggiornata in un'altra finestra. Chiudi questa finestra e riapri l'app."),
        };
      },
    })
      .then((db) => {
        this.#db = db;
        return db;
      })
      .finally(() => {
        this.#opening = null;
      });
    return this.#opening;
  }
}

export const app = new AppState();
