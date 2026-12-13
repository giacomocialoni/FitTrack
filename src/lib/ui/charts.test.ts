import { describe, expect, it } from "vitest";
import { nearestIndex, niceStep, rangeTicks, scaleLinear, zeroBasedTicks } from "./charts";

describe("scale dei grafici", () => {
  it("sceglie passi tondi", () => {
    expect(niceStep(0.7)).toBe(1);
    expect(niceStep(1.2)).toBe(2);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(7)).toBe(10);
    expect(niceStep(23)).toBe(50);
    expect(niceStep(0.03)).toBeCloseTo(0.05);
    expect(niceStep(0)).toBe(1);
  });

  it("parte da zero e copre il massimo", () => {
    expect(zeroBasedTicks(3)).toEqual([0, 1, 2, 3]);
    expect(zeroBasedTicks(4)).toEqual([0, 2, 4]);
    expect(zeroBasedTicks(24)).toEqual([0, 10, 20, 30]);
    expect(zeroBasedTicks(0)).toEqual([0, 1]);
    expect(zeroBasedTicks(2)).toEqual([0, 1, 2]);
  });

  it("per i valori lontani dallo zero usa solo l'intervallo utile", () => {
    expect(rangeTicks(76.4, 79.8)).toEqual([76, 78, 80]);
    expect(rangeTicks(80, 80)).toEqual([78, 80, 82]);
    expect(rangeTicks(2.1, 2.45)).toEqual([2, 2.2, 2.4, 2.6]);
  });

  it("converte valori in posizioni e trova il punto più vicino", () => {
    expect(scaleLinear(5, [0, 10], [0, 200])).toBe(100);
    expect(scaleLinear(3, [3, 3], [0, 200])).toBe(100);
    expect(nearestIndex([0, 10, 20, 30], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20, 30], 16)).toBe(2);
    expect(nearestIndex([0, 10, 20, 30], 99)).toBe(3);
    expect(nearestIndex([5], 0)).toBe(0);
  });
});
