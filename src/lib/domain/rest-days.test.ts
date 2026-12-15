import { describe, expect, it } from "vitest";
import { setRestDay } from "./rest-days";

describe("giorni di riposo", () => {
  it("aggiunge e toglie un giorno, in ordine da lunedì e senza doppioni", () => {
    expect(setRestDay([], 0, true)).toEqual([0]);
    expect(setRestDay([0], 3, true)).toEqual([3, 0]);
    expect(setRestDay([3, 0], 3, true)).toEqual([3, 0]);
    expect(setRestDay([3, 0, 0], 0, false)).toEqual([3]);
    expect(setRestDay([6, 1], 5, true)).toEqual([1, 5, 6]);
  });
});
