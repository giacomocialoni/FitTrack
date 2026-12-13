import { describe, expect, it } from "vitest";
import { clampValue, stepValue } from "./numeric";

const weight = { min: 0, max: 500, step: 1, decimals: 2 };

describe("stepper numerico", () => {
  it("fa un passo alla volta restando nei limiti", () => {
    expect(stepValue(10, 1, { min: 1, max: 100, step: 1 })).toBe(11);
    expect(stepValue(1, -1, { min: 1, max: 100, step: 1 })).toBe(1);
    expect(stepValue(100, 1, { min: 1, max: 100, step: 1 })).toBe(100);
    expect(stepValue(90, -1, { min: 0, max: 3600, step: 15 })).toBe(75);
  });

  it("non introduce errori di virgola mobile", () => {
    expect(stepValue(2.5, 1, weight)).toBe(3.5);
    expect(stepValue(0.1, 1, { min: 0, max: 10, step: 0.2, decimals: 1 })).toBe(0.3);
    expect(stepValue(0.5, -1, weight)).toBe(0);
  });

  it("riporta nei limiti e arrotonda i valori scritti a mano", () => {
    expect(clampValue(612, weight)).toBe(500);
    expect(clampValue(-3, weight)).toBe(0);
    expect(clampValue(2.567, weight)).toBe(2.57);
    expect(clampValue(7.6, { min: 1, max: 100, step: 1 })).toBe(8);
  });
});
