/**
 * Azioni rapide del giorno (specifica §6.1): creatina (§6.9) e peso corporeo (§6.8).
 */
import { createWeightEntry, type WeightProblem, weightProblem } from "../domain/body-weight";
import { withCreatineDay } from "../domain/calendar";
import { isFutureDay } from "../domain/dates";
import { createId } from "../domain/ids";
import type { BodyWeightEntry } from "../domain/types";
import { formatWeight } from "../ui/format";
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
    if (this.#app.data.bodyWeight.some((entry) => entry.id === entryId)) {
      await this.#app.removeBodyWeight(entryId);
    }
  }
}

export const dailyActions = new DailyActions(app);
