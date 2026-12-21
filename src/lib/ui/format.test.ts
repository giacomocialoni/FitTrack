import { describe, expect, it } from "vitest";
import {
  capitalize,
  formatClock,
  formatDuration,
  formatKg,
  formatLongDate,
  formatMonthYear,
  formatNumber,
  formatPercent,
  formatShortDate,
  withArticle,
  formatTime,
  formatTotalTime,
  formatWeight,
  formatWeightChange,
  formatWorkoutDuration,
  joinParts,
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

  it("con l'articolo, che davanti a 8 e 11 perde la vocale", () => {
    expect(withArticle("il", "7 dic")).toBe("il 7 dic");
    expect(withArticle("il", "8 dic")).toBe("l'8 dic");
    expect(withArticle("del", "11 dic 2025")).toBe("dell'11 dic 2025");
    expect(withArticle("al", "18 nov")).toBe("al 18 nov");
    expect(withArticle("al", "1 mar")).toBe("al 1 mar");
  });
});

describe("durata di un allenamento", () => {
  it("arrotonda al minuto da un minuto in su", () => {
    expect(formatWorkoutDuration(45)).toBe("45 s");
    expect(formatWorkoutDuration(194)).toBe("3 min");
    expect(formatWorkoutDuration(3150)).toBe("53 min");
    expect(formatWorkoutDuration(3929)).toBe("1 h 5 min");
  });

  it("nel tempo totale dello storico, oltre le 10 ore mostra solo le ore", () => {
    expect(formatTotalTime(3120)).toBe("52 min");
    expect(formatTotalTime(35_100)).toBe("9 h 45 min");
    expect(formatTotalTime(36_000)).toBe("10 h");
    expect(formatTotalTime(36_060)).toBe("10 h");
    expect(formatTotalTime(547_400)).toBe("152 h");
  });
});

describe("parti di una riga", () => {
  it("va a capo solo tra una parte e l'altra", () => {
    expect(joinParts(["5 esercizi", "circa 35 min"])).toBe("5\u00a0esercizi\u00a0· circa\u00a035\u00a0min");
    expect(joinParts(["Petto"])).toBe("Petto");
    expect(joinParts([])).toBe("");
    expect(joinParts(["18:00", "", "Parziale"])).toBe("18:00\u00a0· Parziale");
  });
});

describe("peso corporeo", () => {
  it("ha sempre una cifra decimale", () => {
    expect(formatWeight(78)).toBe("78,0 kg");
    expect(formatWeight(78.14)).toBe("78,1 kg");
  });

  it("mostra la variazione con il segno, «stabile» se arrotondata è zero", () => {
    expect(formatWeightChange(0.3)).toBe("+0,3 kg");
    expect(formatWeightChange(-0.25)).toBe("\u22120,3 kg");
    expect(formatWeightChange(0)).toBe("stabile");
    expect(formatWeightChange(0.04)).toBe("stabile");
    expect(formatWeightChange(-0.04)).toBe("stabile");
    expect(formatWeightChange(0.05)).toBe("+0,1 kg");
  });
});

describe("ore e mesi", () => {
  it("scrive l'ora locale con due cifre", () => {
    expect(formatTime(new Date(2026, 11, 13, 7, 5))).toBe("07:05");
    expect(formatTime(new Date(2026, 11, 13, 18, 45))).toBe("18:45");
  });

  it("scrive mese e anno con l'iniziale maiuscola", () => {
    expect(formatMonthYear(new Date(2026, 11, 1))).toBe("Dicembre 2026");
    expect(formatMonthYear(new Date(2027, 0, 31))).toBe("Gennaio 2027");
  });
});
