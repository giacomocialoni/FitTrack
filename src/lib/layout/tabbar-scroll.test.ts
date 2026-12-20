import { describe, expect, it } from "vitest";
import { nextTabBarState, type TabBarScroll } from "./tabbar-scroll";

/** Scorre per le posizioni date e dice, dopo ciascuna, se la barra è compatta. */
function scroll(positions: number[], maxY = 2000): boolean[] {
  let state: TabBarScroll = { compact: false, anchor: 0 };
  return positions.map((y) => {
    state = nextTabBarState(state, { y, maxY });
    return state.compact;
  });
}

describe("barra delle sezioni compatta", () => {
  it("si rimpicciolisce scendendo di più di 24 px, oltre gli 80 px dalla cima", () => {
    expect(scroll([60, 84, 110, 400])).toEqual([false, false, true, true]);
  });

  it("vicino alla cima resta intera", () => {
    expect(scroll([20, 50, 80])).toEqual([false, false, false]);
  });

  it("risalendo di più di 12 px torna intera; i piccoli movimenti non la cambiano", () => {
    expect(scroll([100, 200, 500, 490, 495, 487, 480, 500, 505])).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      true,
    ]);
  });

  it("in fondo alla pagina torna intera", () => {
    expect(scroll([300, 600, 997], 1000)).toEqual([true, true, false]);
  });

  it("nelle pagine corte resta intera", () => {
    expect(scroll([100, 150], 150)).toEqual([false, false]);
  });
});
