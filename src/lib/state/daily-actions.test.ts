import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { sequentialIds } from "../../../tests/builders";
import { toaster } from "../ui/toast.svelte";
import { AppState } from "./app.svelte";
import { DailyActions } from "./daily-actions";

// Domenica 13 dicembre 2026, alle 10:30.
const now = new Date(2026, 11, 13, 10, 30);

async function open(name = `daily-${crypto.randomUUID()}`) {
  const app = new AppState({ databaseName: name, storage: () => null });
  await app.start();
  const actions = new DailyActions(app, { newId: sequentialIds("peso"), now: () => now });
  return { name, app, actions };
}

const lastToast = () => toaster.items.at(-1)!;

describe("creatina (§6.9)", () => {
  it("si segna e si toglie per oggi e per i giorni passati, e resta dopo una ricarica", async () => {
    const { name, app, actions } = await open();
    expect(await actions.setCreatine("2026-12-13", true)).toBe(true);
    expect(await actions.setCreatine("2026-12-01", true)).toBe(true);
    expect(app.data.creatine).toEqual(["2026-12-01", "2026-12-13"]);
    expect(await actions.setCreatine("2026-12-13", false)).toBe(true);
    expect(actions.hasCreatine("2026-12-13")).toBe(false);
    app.closeDatabase();

    const reopened = await open(name);
    expect(reopened.app.data.creatine).toEqual(["2026-12-01"]);
    reopened.app.closeDatabase();
  });

  it("non si segna mai in un giorno futuro", async () => {
    const { app, actions } = await open();
    expect(await actions.setCreatine("2026-12-14", true)).toBe(false);
    expect(app.data.creatine).toEqual([]);
    app.closeDatabase();
  });
});

describe("peso (§6.8)", () => {
  it("registra una misura con una cifra decimale, e si può annullare", async () => {
    const { name, app, actions } = await open();
    const result = await actions.addWeight(78.14, new Date(2026, 11, 13, 7, 50));
    expect(result).toEqual({
      kind: "saved",
      entry: { id: "peso-1", measuredAt: new Date(2026, 11, 13, 7, 50).toISOString(), weightKg: 78.1 },
    });
    expect(lastToast()).toMatchObject({ message: "Peso registrato: 78,1 kg.", tone: "success" });
    expect(app.data.bodyWeight).toHaveLength(1);

    lastToast().action!.run();
    expect(app.data.bodyWeight).toEqual([]);
    // Un altro salvataggio in coda: quando finisce, anche l'annullamento è scritto.
    await app.setCreatine([]);
    app.closeDatabase();
    const reopened = await open(name);
    expect(reopened.app.data.bodyWeight).toEqual([]);
    reopened.app.closeDatabase();
  });

  it("mette una misura passata al suo posto", async () => {
    const { app, actions } = await open();
    await actions.addWeight(78, new Date(2026, 11, 13, 7, 50));
    await actions.addWeight(78.4, new Date(2026, 11, 1, 8, 0));
    expect(app.data.bodyWeight.map((entry) => entry.weightKg)).toEqual([78.4, 78]);
    app.closeDatabase();
  });

  it("corregge una misura, e per qualche secondo si può tornare indietro", async () => {
    const { name, app, actions } = await open();
    const original = { id: "peso-1", measuredAt: new Date(2026, 11, 10, 7, 53).toISOString(), weightKg: 78.1 };
    await actions.addWeight(78.1, new Date(2026, 11, 10, 7, 53));

    const result = await actions.updateWeight("peso-1", 77.84, new Date(2026, 11, 11, 7, 30));
    const corrected = { id: "peso-1", measuredAt: new Date(2026, 11, 11, 7, 30).toISOString(), weightKg: 77.8 };
    expect(result).toEqual({ kind: "saved", entry: corrected });
    expect(lastToast()).toMatchObject({ message: "Misura corretta: 77,8 kg.", tone: "success" });
    expect(app.data.bodyWeight).toEqual([corrected]);

    lastToast().action!.run();
    expect(app.data.bodyWeight).toEqual([original]);
    await app.setCreatine([]);
    app.closeDatabase();
    const reopened = await open(name);
    expect(reopened.app.data.bodyWeight).toEqual([original]);
    reopened.app.closeDatabase();
  });

  it("senza cambiamenti non salva nulla; non accetta un momento nel futuro", async () => {
    const { app, actions } = await open();
    await actions.addWeight(78.1, new Date(2026, 11, 10, 7, 53));
    const [entry] = app.data.bodyWeight;
    const toasts = toaster.items.length;
    expect(await actions.updateWeight("peso-1", 78.1, new Date(entry!.measuredAt))).toEqual({ kind: "saved", entry });
    expect(toaster.items.length).toBe(toasts);
    expect(await actions.updateWeight("peso-1", 78.1, new Date(2026, 11, 14, 8, 0))).toEqual({
      kind: "invalid",
      problem: "future",
    });
    expect(await actions.updateWeight("nessuna", 78, now)).toEqual({ kind: "failed" });
    app.closeDatabase();
  });

  it("elimina una misura, e per qualche secondo la si può rimettere", async () => {
    const { app, actions } = await open();
    await actions.addWeight(78.1, new Date(2026, 11, 10, 7, 53));
    const [entry] = app.data.bodyWeight;
    expect(await actions.removeWeight("peso-1")).toBe(true);
    expect(app.data.bodyWeight).toEqual([]);
    expect(lastToast().message).toBe("Misura eliminata: 78,1 kg del 10 dic.");
    lastToast().action!.run();
    expect(app.data.bodyWeight).toEqual([entry]);
    app.closeDatabase();
  });

  it("non registra un peso fuori dai limiti o una misura nel futuro", async () => {
    const { app, actions } = await open();
    expect(await actions.addWeight(0.5, now)).toEqual({ kind: "invalid", problem: "weight" });
    expect(await actions.addWeight(78, new Date(2026, 11, 14, 7, 0))).toEqual({ kind: "invalid", problem: "future" });
    expect(app.data.bodyWeight).toEqual([]);
    app.closeDatabase();
  });
});

