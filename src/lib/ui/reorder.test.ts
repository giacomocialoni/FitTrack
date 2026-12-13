import { describe, expect, it } from "vitest";
import { type ItemBox, reorderShift, reorderTarget } from "./reorder";

const rows = (...heights: number[]): ItemBox[] => {
  let top = 0;
  return heights.map((height) => {
    const box = { top, height };
    top += height;
    return box;
  });
};

describe("riordino trascinando", () => {
  it("sceglie il posto in base al centro dell'elemento trascinato", () => {
    const boxes = rows(50, 50, 50, 50);
    expect(reorderTarget(boxes, 1, 0)).toBe(1);
    expect(reorderTarget(boxes, 1, 24)).toBe(1);
    expect(reorderTarget(boxes, 1, 60)).toBe(2);
    expect(reorderTarget(boxes, 1, 500)).toBe(3);
    expect(reorderTarget(boxes, 1, -30)).toBe(1);
    expect(reorderTarget(boxes, 1, -60)).toBe(0);
    expect(reorderTarget(boxes, 9, 0)).toBe(9);
  });

  it("funziona anche con righe di altezze diverse", () => {
    const boxes = rows(40, 90, 40);
    expect(reorderTarget(boxes, 0, 60)).toBe(0);
    expect(reorderTarget(boxes, 0, 70)).toBe(1);
    expect(reorderTarget(boxes, 2, -50)).toBe(2);
    expect(reorderTarget(boxes, 2, -70)).toBe(1);
    expect(reorderTarget(boxes, 2, -140)).toBe(0);
  });

  it("fa scorrere solo le righe tra la partenza e l'arrivo", () => {
    expect([0, 1, 2, 3].map((index) => reorderShift(index, 0, 2, 50))).toEqual([0, -50, -50, 0]);
    expect([0, 1, 2, 3].map((index) => reorderShift(index, 3, 1, 50))).toEqual([0, 50, 50, 0]);
    expect([0, 1, 2].map((index) => reorderShift(index, 1, 1, 50))).toEqual([0, 0, 0]);
  });
});
