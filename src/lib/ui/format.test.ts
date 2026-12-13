import { describe, expect, it } from "vitest";
import {
  capitalize,
  formatClock,
  formatCount,
  formatDuration,
  formatKg,
  formatLongDate,
  formatNumber,
  formatPercent,
  formatShortDate,
  formatWorkoutDuration,
  parseClock,
  parseDecimal,
} from "./format";

describe("numeri", () => {
  it("usa la virgola decimale", () => {
    expect(formatNumber(2.5)).toBe("2,5");
    expect(formatNumber(76.44)).toBe("76,4");
    expect(formatNumber(80)).toBe("80");
    expect(formatKg(1.25)).toBe("1,25 kg");
    expect(formatKg(0)).toBe("0 kg");
    expect(formatPercent(75.6)).toBe("76%");
  });

  it("legge i numeri scritti con la virgola o col punto", () => {
    expect(parseDecimal("2,5")).toBe(2.5);
    expect(parseDecimal(" 12 ")).toBe(12);
    expect(parseDecimal("2.")).toBe(2);
    expect(parseDecimal(",5")).toBe(0.5);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("-3")).toBeNull();
    expect(parseDecimal("2,5,1")).toBeNull();
    expect(parseDecimal("dieci")).toBeNull();
  });
});

describe("durate", () => {
  it("mostra il tempo da cronometro", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(65)).toBe("1:05");
    expect(formatClock(59.9)).toBe("0:59");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(-4)).toBe("0:00");
  });

  it("scrive la durata a parole", () => {
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(90)).toBe("1 min 30 s");
    expect(formatDuration(1200)).toBe("20 min");
    expect(formatDuration(3600)).toBe("1 h");
    expect(formatDuration(3900)).toBe("1 h 5 min");
  });

  it("legge minuti e secondi", () => {
    expect(parseClock("1:30")).toBe(90);
    expect(parseClock("90")).toBe(90);
    expect(parseClock("1:02:05")).toBe(3725);
    expect(parseClock("1:75")).toBeNull();
    expect(parseClock("1:3a")).toBeNull();
    expect(parseClock("")).toBeNull();
  });
});

describe("date", () => {
  it("scrive la data per esteso, con l'anno solo se diverso", () => {
    const now = new Date(2026, 11, 13, 20, 0);
    expect(formatLongDate(new Date(2026, 11, 13), now)).toBe("domenica 13 dicembre");
    expect(formatLongDate(new Date(2025, 11, 15), now)).toBe("lunedì 15 dicembre 2025");
    expect(capitalize("domenica 13 dicembre")).toBe("Domenica 13 dicembre");
  });
});

describe("date brevi", () => {
  it("mostra giorno e mese, con l'anno solo se diverso", () => {
    const now = new Date("2026-12-13T10:00:00+01:00");
    expect(formatShortDate(new Date("2026-12-05T18:00:00+01:00"), now)).toBe("5 dic");
    expect(formatShortDate(new Date("2025-03-01T09:00:00+01:00"), now)).toBe("1 mar 2025");
  });
});

describe("durata di un allenamento", () => {
  it("arrotonda al minuto da un minuto in su", () => {
    expect(formatWorkoutDuration(45)).toBe("45 s");
    expect(formatWorkoutDuration(194)).toBe("3 min");
    expect(formatWorkoutDuration(3150)).toBe("53 min");
    expect(formatWorkoutDuration(3929)).toBe("1 h 5 min");
  });
});

describe("quantità", () => {
  it("usa il singolare solo per uno", () => {
    expect(formatCount(1, "esercizio", "esercizi")).toBe("1 esercizio");
    expect(formatCount(0, "esercizio", "esercizi")).toBe("0 esercizi");
    expect(formatCount(1200, "serie", "serie")).toBe("1200 serie");
  });
});
