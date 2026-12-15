import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import { app } from "../../lib/state/app.svelte";
import SettingsScreen from "../settings/SettingsScreen.svelte";
import ExerciseProgressScreen from "./ExerciseProgressScreen.svelte";
import HistoryView from "./HistoryView.svelte";
import ProgressView from "./ProgressView.svelte";
import SessionDetailScreen from "./SessionDetailScreen.svelte";
import WeightView from "./WeightView.svelte";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("Stats alla prima apertura, senza dati (§9)", () => {
  it("ogni vista spiega cosa fare per iniziare", () => {
    expect(app.data.sessions).toEqual([]);
    expect(text(render(ProgressView).body)).toContain("Ancora nessun allenamento");
    expect(text(render(HistoryView).body)).toContain("Lo storico è vuoto");
    expect(text(render(WeightView).body)).toContain("Nessuna misura del peso");
  });

  it("un allenamento eliminato o un esercizio mai fatto lo dicono", () => {
    expect(text(render(SessionDetailScreen, { props: { sessionId: "nessuno" } }).body)).toContain("Allenamento non trovato");
    expect(text(render(ExerciseProgressScreen, { props: { exerciseId: "plank" } }).body)).toContain(
      "Nessun dato per questo esercizio",
    );
  });

  it("senza dati le impostazioni non chiedono un backup", () => {
    const settings = text(render(SettingsScreen).body);
    expect(settings).toContain("Esporta il backup");
    expect(settings).not.toContain("Nessun backup finora");
  });
});
