/**
 * Azioni rapide del giorno (specifica §6.1): creatina (§6.9) e peso corporeo (§6.8).
 */
import { createWeightEntry, type WeightProblem, weightProblem } from "../domain/body-weight";
import { withCreatineDay } from "../domain/calendar";
import { isFutureDay } from "../domain/dates";
import { createId } from "../domain/ids";
import type { BodyWeightEntry } from "../domain/types";
import { formatShortDate, formatWeight } from "../ui/format";
import { showToast } from "../ui/toast.svelte";
import { type AppState, app } from "./app.svelte";

export type AddWeightResult =
  | { kind: "saved"; entry: BodyWeightEntry }
  | { kind: "invalid"; problem: WeightProblem }
  | { kind: "failed" };

export interface DailyActionsOptions {
  newId?: () => string;
  now?: () => Date;
}

export class DailyActions {
  readonly #app: AppState;
  readonly #newId: () => string;
  readonly #now: () => Date;

  constructor(appState: AppState, options: DailyActionsOptions = {}) {
    this.#app = appState;
    this.#newId = options.newId ?? createId;
    this.#now = options.now ?? (() => new Date());
  }

  hasCreatine(key: string): boolean {
    return this.#app.data.creatine.includes(key);
  }

  /** Segna o toglie la creatina di un giorno: oggi o un giorno passato, mai un giorno futuro. */
  async setCreatine(key: string, taken: boolean): Promise<boolean> {
    if (isFutureDay(key, this.#now())) {
      return false;
    }
    if (this.hasCreatine(key) === taken) {
      return true;
    }
    return this.#app.setCreatine(withCreatineDay(this.#app.data.creatine, key, taken));
  }

  /** Registra una misura del peso. Per qualche secondo si può annullare. */
  async addWeight(weightKg: number, measuredAt: Date): Promise<AddWeightResult> {
    const problem = weightProblem(weightKg, measuredAt, this.#now());
    if (problem) {
      return { kind: "invalid", problem };
    }
    const entry = createWeightEntry(weightKg, measuredAt, this.#newId());
    if (!(await this.#app.saveBodyWeight(entry))) {
      return { kind: "failed" };
    }
    showToast(`Peso registrato: ${formatWeight(entry.weightKg)}.`, {
      tone: "success",
      action: { label: "Annulla", run: () => void this.#undoAdd(entry.id) },
    });
    return { kind: "saved", entry };
  }

  async #undoAdd(entryId: string): Promise<void> {
    if (this.#findWeight(entryId)) {
      await this.#app.removeBodyWeight(entryId);
    }
  }

  /** Corregge peso e momento di una misura sbagliata. Per qualche secondo si può annullare. */
  async updateWeight(entryId: string, weightKg: number, measuredAt: Date): Promise<AddWeightResult> {
    const previous = this.#findWeight(entryId);
    if (!previous) {
      return { kind: "failed" };
    }
    const problem = weightProblem(weightKg, measuredAt, this.#now());
    if (problem) {
      return { kind: "invalid", problem };
    }
    const sameMoment = measuredAt.getTime() === Date.parse(previous.measuredAt);
    const corrected = createWeightEntry(weightKg, measuredAt, entryId);
    const entry = sameMoment ? { ...corrected, measuredAt: previous.measuredAt } : corrected;
    if (sameMoment && entry.weightKg === previous.weightKg) {
      return { kind: "saved", entry: previous };
    }
    if (!(await this.#app.saveBodyWeight(entry))) {
      return { kind: "failed" };
    }
    showToast(`Misura corretta: ${formatWeight(entry.weightKg)}.`, {
      tone: "success",
      action: { label: "Annulla", run: () => void this.#undoUpdate(previous, entry) },
    });
    return { kind: "saved", entry };
  }

  /** Torna alla misura di prima, ma solo se nel frattempo non è cambiata altrimenti. */
  async #undoUpdate(previous: BodyWeightEntry, applied: BodyWeightEntry): Promise<void> {
    const current = this.#findWeight(applied.id);
    if (current && current.weightKg === applied.weightKg && current.measuredAt === applied.measuredAt) {
      await this.#app.saveBodyWeight(previous);
    }
  }

  /** Elimina una misura (la conferma la chiede l'interfaccia). Per qualche secondo si può annullare. */
  async removeWeight(entryId: string): Promise<boolean> {
    const entry = this.#findWeight(entryId);
    if (!entry || !(await this.#app.removeBodyWeight(entryId))) {
      return false;
    }
    const date = formatShortDate(new Date(entry.measuredAt), this.#now());
    showToast(`Misura eliminata: ${formatWeight(entry.weightKg)} del ${date}.`, {
      action: { label: "Annulla", run: () => void this.#restoreWeight(entry) },
    });
    return true;
  }

  async #restoreWeight(entry: BodyWeightEntry): Promise<void> {
    if (!this.#findWeight(entry.id)) {
      await this.#app.saveBodyWeight(entry);
    }
  }

  #findWeight(entryId: string): BodyWeightEntry | undefined {
    return this.#app.data.bodyWeight.find((entry) => entry.id === entryId);
  }
}

export const dailyActions = new DailyActions(app);
