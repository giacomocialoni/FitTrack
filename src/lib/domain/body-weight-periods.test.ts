import { describe, expect, it } from "vitest";
import { recentWeights, weightPoints, weightWindow } from "./body-weight";
import type { BodyWeightEntry } from "./types";

const entries: BodyWeightEntry[] = [
  { id: "c", measuredAt: "2026-12-13T08:00:00+01:00", weightKg: 79.9 },
  { id: "a", measuredAt: "2026-12-06T23:00:00+01:00", weightKg: 80 },
  { id: "b", measuredAt: "2026-12-07T07:00:00+01:00", weightKg: 79.6 },
];
const now = new Date(2026, 11, 13, 10, 30);

describe("andamento del peso (§6.8)", () => {
  it("il periodo copre gli ultimi giorni interi, oggi compreso, fino ad adesso", () => {
    expect(weightWindow(7, now)).toEqual({ from: new Date(2026, 11, 7).getTime(), to: now.getTime() });
  });

  it("mostra solo le misure del periodo, senza aggiungerne", () => {
    expect(weightPoints(entries, 7, now).map((point) => [point.id, point.value])).toEqual([
      ["b", 79.6],
      ["c", 79.9],
    ]);
    expect(weightPoints(entries, 30, now)).toHaveLength(3);
  });

  it("elenca le ultime misure con la variazione rispetto a quella prima", () => {
    expect(recentWeights(entries, 2).map(({ entry, change }) => [entry.id, change])).toEqual([
      ["c", 0.3],
      ["b", -0.4],
    ]);
    expect(recentWeights(entries).at(-1)).toEqual({ entry: entries[1], change: null });
  });
});
