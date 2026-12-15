/**
 * Azioni sullo storico (specifica §6.3): le note si modificano anche dopo; una sessione
 * si elimina dopo la conferma chiesta dall'interfaccia, e per qualche secondo si può annullare.
 */
import type { Session } from "../domain/types";
import { setExerciseNote, setSessionNote } from "../domain/workout";
import { formatShortDate } from "../ui/format";
import { showToast } from "../ui/toast.svelte";
import { type AppState, app } from "./app.svelte";

export interface HistoryActionsOptions {
  now?: () => Date;
}

export class HistoryActions {
  readonly #app: AppState;
  readonly #now: () => Date;

  constructor(appState: AppState, options: HistoryActionsOptions = {}) {
    this.#app = appState;
    this.#now = options.now ?? (() => new Date());
  }

  find(sessionId: string): Session | undefined {
    return this.#app.data.sessions.find((session) => session.id === sessionId);
  }

  setSessionNote(sessionId: string, note: string): Promise<boolean> {
    return this.#update(sessionId, (session) => setSessionNote(session, note));
  }

  setExerciseNote(sessionId: string, entryId: string, note: string): Promise<boolean> {
    return this.#update(sessionId, (session) => setExerciseNote(session, entryId, note));
  }

  async remove(sessionId: string): Promise<boolean> {
    const session = this.find(sessionId);
    if (!session || !(await this.#app.removeSession(sessionId))) {
      return false;
    }
    const date = formatShortDate(new Date(session.startedAt), this.#now());
    showToast(`Allenamento eliminato: ${session.planName}, ${date}.`, {
      action: { label: "Annulla", run: () => void this.#restore(session) },
    });
    return true;
  }

  async #restore(session: Session): Promise<void> {
    if (!this.find(session.id)) {
      await this.#app.updateSession(session);
    }
  }

  async #update(sessionId: string, change: (session: Session) => Session): Promise<boolean> {
    const session = this.find(sessionId);
    if (!session) {
      return false;
    }
    const updated = change(session);
    if (updated === session) {
      return true;
    }
    if (!(await this.#app.updateSession(updated))) {
      return false;
    }
    showToast("Nota salvata.", { tone: "success" });
    return true;
  }
}

export const historyActions = new HistoryActions(app);
