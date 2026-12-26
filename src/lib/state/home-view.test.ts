import { describe, expect, it } from "vitest";
import { HomeView } from "./home-view.svelte";

describe("calendario della Home", () => {
  it("parte da oggi e ricorda la scelta", () => {
    const view = new HomeView(new Date(2026, 11, 15, 9));
    expect({ month: view.month, selected: view.selected }).toEqual({ month: { year: 2026, month: 11 }, selected: "2026-12-15" });
    view.selected = "2026-12-12";
    view.follow("2026-12-15");
    expect(view.selected).toBe("2026-12-12");
  });

  it("a mezzanotte segue il nuovo oggi solo se si guardava oggi", () => {
    const watching = new HomeView(new Date(2026, 11, 31, 23));
    watching.follow("2027-01-01");
    expect({ month: watching.month, selected: watching.selected }).toEqual({
      month: { year: 2027, month: 0 },
      selected: "2027-01-01",
    });

    const elsewhere = new HomeView(new Date(2026, 11, 31, 23));
    elsewhere.selected = "2026-12-12";
    elsewhere.month = { year: 2026, month: 10 };
    elsewhere.follow("2027-01-01");
    expect({ month: elsewhere.month, selected: elsewhere.selected }).toEqual({
      month: { year: 2026, month: 10 },
      selected: "2026-12-12",
    });
  });
});

describe("fiamma delle settimane di fila", () => {
  it("si accende solo quando aumentano, e una volta sola", () => {
    const view = new HomeView();
    // La prima volta si prende nota e basta: aprire l'app non è un traguardo.
    expect(view.noteStreak(3)).toBe(false);
    expect(view.noteStreak(3)).toBe(false);
    expect(view.noteStreak(4)).toBe(true);
    expect(view.noteStreak(4)).toBe(false);
  });

  it("dopo una serie interrotta riparte dal nuovo valore", () => {
    const view = new HomeView();
    view.noteStreak(6);
    expect(view.noteStreak(0)).toBe(false);
    expect(view.noteStreak(1)).toBe(true);
  });
});
