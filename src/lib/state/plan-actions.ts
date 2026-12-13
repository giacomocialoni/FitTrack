/**
 * Azioni sulle schede (specifica §6.4 e §8): salvataggio dall'editor, duplicazione,
 * eliminazione con "Annulla", progressione, importazione ed esportazione dei file.
 */
import {
  catalogFileName,
  createCatalogExport,
  createPlansFile,
  ImportError,
  parseImportText,
  plansFileName,
  toJsonText,
} from "../data/formats";
import { type ImportSummary, isEmptySummary } from "../data/merge";
import { getExercise } from "../domain/catalog";
import { createId } from "../domain/ids";
import {
  applyPlanSuggestions,
  hasIssues,
  insertPlanAfter,
  insertPlanAt,
  normalizePlan,
  type PlanIssues,
  planIssues,
  removePlan,
  upsertPlan,
} from "../domain/plan-editor";
import { duplicatePlan } from "../domain/plans";
import { planProgressionSuggestions, type ProgressionSuggestion } from "../domain/progression";
import type { Plan } from "../domain/types";
import { parsePlan, ValidationError } from "../domain/validation";
import { downloadText } from "../ui/download";
import { showToast } from "../ui/toast.svelte";
import { type AppState, app } from "./app.svelte";
import { describeImportSummary } from "./messages";

export type SaveResult =
  | { kind: "saved"; plan: Plan; created: boolean }
  /** issues: errori da mostrare sui campi; message: errore che i campi non spiegano da soli. */
  | { kind: "invalid"; issues: PlanIssues; message: string | null }
  | { kind: "failed" };

export type ImportResult =
  | { kind: "imported"; summary: ImportSummary }
  | { kind: "invalid"; message: string }
  | { kind: "failed" };

export interface PlanSuggestion {
  entryId: string;
  suggestion: ProgressionSuggestion;
}

export interface PlanActionsOptions {
  newId?: () => string;
  /** Salva un file: nell'app lo scarica (su iPhone apre la condivisione), nei test lo raccoglie. */
  download?: (fileName: string, text: string) => void;
}

export class PlanActions {
  readonly #app: AppState;
  readonly #newId: () => string;
  readonly #download: (fileName: string, text: string) => void;

  constructor(appState: AppState, options: PlanActionsOptions = {}) {
    this.#app = appState;
    this.#newId = options.newId ?? createId;
    this.#download = options.download ?? ((fileName, text) => downloadText(fileName, text));
  }

  find(planId: string): Plan | undefined {
    return this.#app.data.plans.find((plan) => plan.id === planId);
  }

  /** Salva la scheda dell'editor, nuova o modificata, solo se supera i controlli di §5.2. */
  async save(draft: Plan): Promise<SaveResult> {
    const plan = normalizePlan(draft);
    const issues = planIssues(plan);
    if (hasIssues(issues)) {
      return { kind: "invalid", issues, message: null };
    }
    try {
      parsePlan(plan, "Scheda");
    } catch (error) {
      if (error instanceof ValidationError) {
        return { kind: "invalid", issues, message: error.message };
      }
      throw error;
    }
    const created = this.find(plan.id) === undefined;
    if (!(await this.#app.savePlans(upsertPlan(this.#app.data.plans, plan)))) {
      return { kind: "failed" };
    }
    showToast(created ? `Scheda creata: ${plan.name}.` : `Scheda salvata: ${plan.name}.`, { tone: "success" });
    return { kind: "saved", plan, created };
  }

  /** Copia subito dopo l'originale, con nuovi id e " (copia)" nel nome (§6.4). */
  async duplicate(planId: string, onEdit?: (copy: Plan) => void): Promise<Plan | null> {
    const original = this.find(planId);
    if (!original) {
      return null;
    }
    const copy = duplicatePlan(original, this.#newId);
    if (!(await this.#app.savePlans(insertPlanAfter(this.#app.data.plans, copy, original.id)))) {
      return null;
    }
    showToast(`Scheda duplicata: ${copy.name}.`, {
      tone: "success",
      action: onEdit ? { label: "Modifica", run: () => onEdit(copy) } : undefined,
    });
    return copy;
  }

  /** Elimina la scheda (la conferma la chiede l'interfaccia); per qualche secondo si può annullare. */
  async remove(planId: string): Promise<boolean> {
    const plans = this.#app.data.plans;
    const index = plans.findIndex((plan) => plan.id === planId);
    const plan = plans[index];
    if (!plan || !(await this.#app.savePlans(removePlan(plans, planId)))) {
      return false;
    }
    showToast(`Scheda eliminata: ${plan.name}.`, {
      action: { label: "Annulla", run: () => void this.#restore(plan, index) },
    });
    return true;
  }

  async #restore(plan: Plan, index: number): Promise<void> {
    if (this.find(plan.id) === undefined) {
      await this.#app.savePlans(insertPlanAt(this.#app.data.plans, plan, index));
    }
  }

  /** Suggerimenti di progressione della scheda, esercizio per esercizio (§7.5). */
  suggestions(plan: Plan): PlanSuggestion[] {
    return planProgressionSuggestions(plan, this.#app.data.sessions);
  }

  /**
   * Applica i suggerimenti indicati, o tutti se non se ne indica nessuno. Il tocco su
   * "Applica" è la conferma esplicita di §6.4; per qualche secondo si può annullare.
   */
  async applySuggestions(planId: string, entryIds?: readonly string[]): Promise<number> {
    const plan = this.find(planId);
    if (!plan) {
      return 0;
    }
    const chosen = this.suggestions(plan).filter((item) => entryIds === undefined || entryIds.includes(item.entryId));
    const updated = applyPlanSuggestions(plan, chosen);
    if (updated === plan || !(await this.#app.savePlans(upsertPlan(this.#app.data.plans, updated)))) {
      return 0;
    }
    showToast(this.#appliedMessage(plan, chosen), {
      tone: "success",
      action: { label: "Annulla", run: () => void this.#undoUpdate(plan, updated) },
    });
    return chosen.length;
  }

  #appliedMessage(plan: Plan, chosen: readonly PlanSuggestion[]): string {
    const [only] = chosen;
    if (chosen.length === 1 && only) {
      const entry = plan.exercises.find((item) => item.id === only.entryId);
      const name = entry ? (getExercise(entry.exerciseId)?.name ?? entry.exerciseId) : plan.name;
      return `Progressione applicata: ${name}.`;
    }
    return `Progressione applicata a ${chosen.length} esercizi.`;
  }

  /** Torna alla scheda di prima, ma solo se nel frattempo non è cambiata altrimenti. */
  async #undoUpdate(previous: Plan, applied: Plan): Promise<void> {
    if (this.find(previous.id) === applied) {
      await this.#app.savePlans(upsertPlan(this.#app.data.plans, previous));
    }
  }

  /** Importa un file di schede o un backup, della v1 o della v2: si unisce, non sostituisce mai (§8.4). */
  async importText(text: string): Promise<ImportResult> {
    let payload: ReturnType<typeof parseImportText>;
    try {
      payload = parseImportText(text);
    } catch (error) {
      if (error instanceof ImportError || error instanceof ValidationError) {
        return { kind: "invalid", message: error.message };
      }
      throw error;
    }
    const summary = await this.#app.importPayload(payload);
    if (!summary) {
      return { kind: "failed" };
    }
    showToast(
      isEmptySummary(summary) ? "Nessuna novità: c'era già tutto." : `Importato: ${describeImportSummary(summary)}.`,
      { tone: "success" },
    );
    return { kind: "imported", summary };
  }

  /** File con tutte le schede (§8.2). */
  exportPlans(): void {
    this.#download(plansFileName, toJsonText(createPlansFile(this.#app.data.plans)));
  }

  /** Catalogo da dare a un'AI insieme ai propri obiettivi (§8.3). */
  exportCatalog(): void {
    this.#download(catalogFileName, toJsonText(createCatalogExport()));
  }
}

export const planActions = new PlanActions(app);
