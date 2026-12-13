import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry, sequentialIds } from "../../../tests/builders";
import { catalogFileName, createPlansFile, fileFormats, plansFileName, toJsonText } from "../data/formats";
import type { ImportPayload } from "../data/merge";
import { exerciseCatalog } from "../domain/catalog";
import { addPlanExercises, createEmptyPlan } from "../domain/plan-editor";
import type { Plan, Session } from "../domain/types";
import { toaster } from "../ui/toast.svelte";
import { AppState } from "./app.svelte";
import { PlanActions } from "./plan-actions";

const bench = "panca-piana-bilanciere";
const squat = "squat-corpo-libero";

interface Harness {
  name: string;
  app: AppState;
  actions: PlanActions;
  files: { name: string; text: string }[];
}

async function open(name = `plans-${crypto.randomUUID()}`): Promise<Harness> {
  const app = new AppState({ databaseName: name, storage: () => null });
  await app.start();
  const files: Harness["files"] = [];
  const actions = new PlanActions(app, {
    newId: sequentialIds("nuovo"),
    download: (fileName, text) => files.push({ name: fileName, text }),
  });
  return { name, app, actions, files };
}

/** Chiude e riapre l'archivio, come una ricarica della pagina. */
async function reload(harness: Harness): Promise<Harness> {
  harness.app.closeDatabase();
  return open(harness.name);
}

function payload(plans: Plan[], sessions: Session[] = []): ImportPayload {
  return { kind: "backup", plans, sessions, activeSession: null, bodyWeight: [], creatine: [], preferences: {}, converted: 0 };
}

const lastToast = () => toaster.items.at(-1)!;
const planIds = (harness: Harness) => harness.app.data.plans.map((plan) => plan.id);

describe("editor: salvataggio", () => {
  it("crea una scheda nuova e la ritrova dopo una ricarica", async () => {
    const harness = await open();
    const draft = addPlanExercises({ ...createEmptyPlan("push"), name: "  Push A  ", category: "chest" }, [bench], []);
    expect(await harness.actions.save(draft)).toMatchObject({ kind: "saved", created: true, plan: { name: "Push A" } });
    expect(lastToast().message).toBe("Scheda creata: Push A.");

    const reopened = await reload(harness);
    expect(reopened.app.data.plans).toEqual([{ ...draft, name: "Push A" }]);
    reopened.app.closeDatabase();
  });

  it("non salva una scheda senza nome o senza esercizi, e dice quale campo sistemare", async () => {
    const harness = await open();
    expect(await harness.actions.save(createEmptyPlan("vuota"))).toEqual({
      kind: "invalid",
      issues: { name: "Scrivi un nome per la scheda.", exercises: "Aggiungi almeno un esercizio." },
      message: null,
    });
    const unknown = makePlan("strana", [{ ...repsEntry(bench, 3, 8, 40), exerciseId: "inventato" }], "Strana");
    const result = await harness.actions.save(unknown);
    expect(result.kind).toBe("invalid");
    expect(result.kind === "invalid" && result.message).toContain("«inventato» non esiste nel catalogo");
    expect(harness.app.data.plans).toEqual([]);
    harness.app.closeDatabase();
  });

  it("salva le modifiche di una scheda nella sua posizione", async () => {
    const harness = await open();
    const plans = [makePlan("a", [repsEntry(bench, 3, 8, 40)], "A"), makePlan("b", [repsEntry(squat, 3, 12, 0)], "B")];
    await harness.app.importPayload(payload(plans));
    expect(await harness.actions.save({ ...plans[0]!, name: "A bis" })).toMatchObject({ kind: "saved", created: false });
    expect(harness.app.data.plans.map((plan) => plan.name)).toEqual(["A bis", "B"]);
    expect(lastToast().message).toBe("Scheda salvata: A bis.");
    harness.app.closeDatabase();
  });
});

describe("duplica ed elimina", () => {
  const plans = ["a", "b", "c"].map((id) => makePlan(id, [repsEntry(bench, 3, 8, 40)], id.toUpperCase()));

  it("duplica subito dopo l'originale con nuovi id, e propone di modificare la copia", async () => {
    const harness = await open();
    await harness.app.importPayload(payload(plans));
    const edited: Plan[] = [];
    const copy = await harness.actions.duplicate("a", (plan) => edited.push(plan));
    expect(copy).toMatchObject({ id: "nuovo-1", name: "A (copia)", exercises: [{ id: "nuovo-2", exerciseId: bench }] });
    expect(planIds(harness)).toEqual(["a", "nuovo-1", "b", "c"]);
    expect(lastToast().message).toBe("Scheda duplicata: A (copia).");
    lastToast().action!.run();
    expect(edited).toEqual([copy]);
    harness.app.closeDatabase();
  });

  it("elimina una scheda e con Annulla la rimette al suo posto", async () => {
    const harness = await open();
    await harness.app.importPayload(payload(plans));
    expect(await harness.actions.remove("b")).toBe(true);
    expect(planIds(harness)).toEqual(["a", "c"]);
    expect(lastToast().message).toBe("Scheda eliminata: B.");

    lastToast().action!.run();
    expect(planIds(harness)).toEqual(["a", "b", "c"]);
    // Un altro salvataggio in coda: quando finisce, anche il ripristino è scritto.
    await harness.app.savePlans(harness.app.data.plans);
    const reopened = await reload(harness);
    expect(planIds(reopened)).toEqual(["a", "b", "c"]);
    expect(await reopened.actions.remove("non-esiste")).toBe(false);
    reopened.app.closeDatabase();
  });
});

describe("progressione", () => {
  it("applica un suggerimento alla volta o tutti insieme, e si può annullare", async () => {
    const harness = await open();
    const plan = makePlan("p", [repsEntry(bench, 3, 8, 40), repsEntry(squat, 3, 12, 0)], "Petto e gambe");
    await harness.app.importPayload(payload([plan], [concludedSession(plan, "2026-12-01T18:00:00+01:00")]));
    const current = () => harness.actions.find("p")!;
    expect(harness.actions.suggestions(current())).toHaveLength(2);

    expect(await harness.actions.applySuggestions("p", [plan.exercises[0]!.id])).toBe(1);
    expect(current().exercises[0]).toMatchObject({ weightKg: 42 });
    expect(lastToast().message).toBe("Progressione applicata: Panca piana con bilanciere.");
    expect(harness.actions.suggestions(current()).map((item) => item.entryId)).toEqual([plan.exercises[1]!.id]);

    lastToast().action!.run();
    expect(current()).toEqual(plan);

    expect(await harness.actions.applySuggestions("p")).toBe(2);
    expect(current().exercises.map((entry) => (entry.measure === "reps" ? [entry.reps, entry.weightKg] : null))).toEqual([
      [8, 42],
      [13, 0],
    ]);
    expect(lastToast().message).toBe("Progressione applicata a 2 esercizi.");
    expect(harness.actions.suggestions(current())).toEqual([]);
    expect(await harness.actions.applySuggestions("p")).toBe(0);
    harness.app.closeDatabase();
  });

  it("Annulla non tocca una scheda cambiata nel frattempo", async () => {
    const harness = await open();
    const plan = makePlan("p", [repsEntry(bench, 3, 8, 40)], "Petto");
    await harness.app.importPayload(payload([plan], [concludedSession(plan, "2026-12-01T18:00:00+01:00")]));
    await harness.actions.applySuggestions("p");
    const undo = lastToast().action!;
    await harness.actions.save({ ...harness.actions.find("p")!, name: "Petto pesante" });
    undo.run();
    expect(harness.actions.find("p")).toMatchObject({ name: "Petto pesante", exercises: [{ weightKg: 42 }] });
    harness.app.closeDatabase();
  });
});

describe("file", () => {
  it("importa un file di schede e spiega perché un file non va", async () => {
    const harness = await open();
    const text = toJsonText(createPlansFile([makePlan("condivisa", [repsEntry(bench, 3, 8, 40)], "Condivisa")]));
    expect(await harness.actions.importText(text)).toMatchObject({ kind: "imported", summary: { plans: 1 } });
    expect(lastToast().message).toBe("Importato: 1 scheda.");
    expect(await harness.actions.importText(text)).toMatchObject({ kind: "imported", summary: { plans: 0 } });
    expect(lastToast().message).toBe("Nessuna novità: c'era già tutto.");

    expect(await harness.actions.importText("ciao")).toEqual({
      kind: "invalid",
      message: "Il file non è un JSON valido: controlla di aver scelto il file giusto.",
    });
    const unknown = await harness.actions.importText(text.replaceAll(bench, "esercizio-inventato"));
    expect(unknown.kind).toBe("invalid");
    expect(unknown.kind === "invalid" && unknown.message).toContain("esercizio-inventato");
    expect(planIds(harness)).toEqual(["condivisa"]);
    harness.app.closeDatabase();
  });

  it("esporta le schede, che si possono reimportare, e il catalogo per l'AI", async () => {
    const harness = await open();
    await harness.app.importPayload(payload([makePlan("a", [repsEntry(bench, 3, 8, 40)], "A")]));
    harness.actions.exportPlans();
    harness.actions.exportCatalog();
    expect(harness.files.map((file) => file.name)).toEqual([plansFileName, catalogFileName]);

    const plansFile = JSON.parse(harness.files[0]!.text) as { format: string; plans: unknown[] };
    expect(plansFile).toMatchObject({ format: fileFormats.plans, version: 2 });
    expect(plansFile.plans).toHaveLength(1);
    expect(await harness.actions.importText(harness.files[0]!.text)).toMatchObject({ summary: { plans: 0 } });

    const catalog = JSON.parse(harness.files[1]!.text) as { format: string; exercises: unknown[] };
    expect(catalog.format).toBe(fileFormats.catalog);
    expect(catalog.exercises).toHaveLength(exerciseCatalog.length);
    harness.app.closeDatabase();
  });
});
