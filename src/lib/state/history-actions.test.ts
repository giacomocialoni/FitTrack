import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry } from "../../../tests/builders";
import { toaster } from "../ui/toast.svelte";
import { AppState } from "./app.svelte";
import { HistoryActions } from "./history-actions";

const now = new Date(2026, 11, 13, 10, 30);
const plan = makePlan("p", [repsEntry("curl-manubri", 3, 10, 12)]);
const recent = concludedSession(plan, "2026-12-08T18:00:00+01:00", { id: "s1" });
const older = concludedSession(plan, "2026-12-01T18:00:00+01:00", { id: "s0" });

async function open(name = `history-${crypto.randomUUID()}`) {
  const app = new AppState({ databaseName: name, storage: () => null });
  await app.start();
  return { name, app, actions: new HistoryActions(app, { now: () => now }) };
}

const lastToast = () => toaster.items.at(-1)!;
const ids = (app: AppState) => app.data.sessions.map((session) => session.id);

describe("storico (§6.3)", () => {
  it("le note della sessione e degli esercizi si modificano anche dopo, e restano", async () => {
    const { name, app, actions } = await open();
    await app.updateSession(recent);
    await app.updateSession(older);
    expect(ids(app)).toEqual(["s0", "s1"]);

    const entryId = recent.exercises[0]!.id;
    expect(await actions.setSessionNote("s1", "Spalla un po' rigida")).toBe(true);
    expect(await actions.setExerciseNote("s1", entryId, "Presa più stretta")).toBe(true);
    expect(lastToast()).toMatchObject({ message: "Nota salvata.", tone: "success" });
    expect(await actions.setSessionNote("nessuna", "x")).toBe(false);
    app.closeDatabase();

    const reopened = await open(name);
    const saved = reopened.app.data.sessions.find((session) => session.id === "s1")!;
    expect(saved.note).toBe("Spalla un po' rigida");
    expect(saved.exercises[0]!.note).toBe("Presa più stretta");
    reopened.app.closeDatabase();
  });

  it("elimina una sessione, e per qualche secondo la si può rimettere al suo posto", async () => {
    const { name, app, actions } = await open();
    await app.updateSession(older);
    await app.updateSession(recent);

    expect(await actions.remove("s0")).toBe(true);
    expect(ids(app)).toEqual(["s1"]);
    expect(lastToast().message).toBe("Allenamento eliminato: Scheda p, 1 dic.");

    lastToast().action!.run();
    expect(ids(app)).toEqual(["s0", "s1"]);
    // Un altro salvataggio in coda: quando finisce, anche il ripristino è scritto.
    await app.setCreatine([]);
    app.closeDatabase();

    const reopened = await open(name);
    expect(ids(reopened.app)).toEqual(["s0", "s1"]);
    reopened.app.closeDatabase();
  });
});
