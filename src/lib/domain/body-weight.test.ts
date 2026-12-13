import { describe, expect, it } from "vitest";
import {
  createWeightEntry,
  insertWeightEntry,
  latestWeight,
  removeWeightEntry,
  roundWeight,
  weightProblem,
} from "./body-weight";
import type { BodyWeightEntry } from "./types";

function entry(id: string, measuredAt: string, weightKg: number): BodyWeightEntry {
  return { id, measuredAt, weightKg };
}

const entries = [
  entry("a", "2026-12-01T07:30:00+01:00", 78.4),
  entry("b", "2026-12-07T07:35:00+01:00", 77.8),
  entry("c", "2026-12-10T07:53:00+01:00", 78.1),
];

describe("latestWeight (§6.8)", () => {
  it("dà l'ultima misura e la variazione rispetto alla precedente", () => {
    expect(latestWeight(entries)).toEqual({ latest: entries[2], previous: entries[1], change: 0.3 });
  });

  it("non dipende dall'ordine in cui arrivano le misure", () => {
    expect(latestWeight([entries[2]!, entries[0]!, entries[1]!])?.latest.id).toBe("c");
  });

  it("con una sola misura non c'è variazione, senza misure non c'è nulla", () => {
    expect(latestWeight([entries[0]!])).toEqual({ latest: entries[0], previous: null, change: null });
    expect(latestWeight([])).toBeNull();
  });
});

describe("misure", () => {
  it("si inseriscono in ordine di tempo, anche nel passato", () => {
    const earlier = entry("d", "2026-12-05T08:00:00+01:00", 78);
    expect(insertWeightEntry(entries, earlier).map((item) => item.id)).toEqual(["a", "d", "b", "c"]);
    expect(entries.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("si tolgono per id", () => {
    expect(removeWeightEntry(entries, "b").map((item) => item.id)).toEqual(["a", "c"]);
  });

  it("si creano con una cifra decimale e l'istante in formato ISO", () => {
    expect(createWeightEntry(78.14, new Date("2026-12-13T08:05:00+01:00"), "x")).toEqual({
      id: "x",
      measuredAt: "2026-12-13T07:05:00.000Z",
      weightKg: 78.1,
    });
    expect(roundWeight(77.95)).toBe(78);
  });
});

describe("weightProblem", () => {
  const now = new Date(2026, 11, 13, 10, 30, 20);

  it("accetta un peso tra 1 e 500 kg, adesso o nel passato", () => {
    expect(weightProblem(78.1, now, now)).toBeNull();
    expect(weightProblem(1, new Date(2025, 0, 1), now)).toBeNull();
    expect(weightProblem(500, new Date(2026, 11, 13, 10, 31), now)).toBeNull();
  });

  it("rifiuta pesi fuori dai limiti", () => {
    expect(weightProblem(0.9, now, now)).toBe("weight");
    expect(weightProblem(500.1, now, now)).toBe("weight");
    expect(weightProblem(Number.NaN, now, now)).toBe("weight");
  });

  it("rifiuta una misura nel futuro", () => {
    expect(weightProblem(78, new Date(2026, 11, 13, 10, 32), now)).toBe("future");
    expect(weightProblem(78, new Date(2026, 11, 14, 8, 0), now)).toBe("future");
  });
});
