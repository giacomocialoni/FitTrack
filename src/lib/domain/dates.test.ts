import { describe, expect, it } from "vitest";
import {
  dayNumber,
  fromDateKey,
  isDateKey,
  isFutureDay,
  parseDateTimeInput,
  startOfDay,
  startOfWeek,
  toDateKey,
  toDateTimeInput,
} from "./dates";

describe("fuso dei test", () => {
  it("usa l'ora italiana, con l'ora legale d'estate", () => {
    expect(new Date(2026, 0, 15, 12).getTimezoneOffset()).toBe(-60);
    expect(new Date(2026, 6, 15, 12).getTimezoneOffset()).toBe(-120);
  });
});

describe("toDateKey", () => {
  it("formatta il giorno locale come AAAA-MM-GG", () => {
    expect(toDateKey(new Date(2026, 11, 12, 9, 30))).toBe("2026-12-12");
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("usa il giorno locale, non quello UTC", () => {
    // Una sessione iniziata alle 23:50 appartiene a quel giorno.
    expect(toDateKey(new Date(2026, 2, 31, 23, 50))).toBe("2026-03-31");
    // Alle 00:30 del 1° gennaio a Roma, in UTC è ancora il 31 dicembre: conta il giorno locale.
    expect(toDateKey(new Date(2027, 0, 1, 0, 30))).toBe("2027-01-01");
  });
});

describe("isDateKey", () => {
  it("accetta solo giorni che esistono", () => {
    expect(isDateKey("2026-12-12")).toBe(true);
    expect(isDateKey("2028-02-29")).toBe(true);
    expect(isDateKey("2026-02-29")).toBe(false);
    expect(isDateKey("2026-13-01")).toBe(false);
    expect(isDateKey("2026-04-31")).toBe(false);
  });

  it("rifiuta formati diversi e valori non testuali", () => {
    expect(isDateKey("2026-1-5")).toBe(false);
    expect(isDateKey("12/12/2026")).toBe(false);
    expect(isDateKey("2026-12-12T10:00:00Z")).toBe(false);
    expect(isDateKey(20261212)).toBe(false);
    expect(isDateKey(null)).toBe(false);
  });
});

describe("startOfDay", () => {
  it("riporta alla mezzanotte locale dello stesso giorno", () => {
    const start = startOfDay(new Date(2026, 11, 12, 18, 45, 10));
    expect(start).toEqual(new Date(2026, 11, 12, 0, 0, 0));
  });
});

describe("dayNumber", () => {
  it("conta i giorni di calendario anche attraverso il cambio d'ora", () => {
    expect(dayNumber(new Date(2026, 2, 30, 0, 30)) - dayNumber(new Date(2026, 2, 28, 23, 30))).toBe(2);
    expect(dayNumber(new Date(2026, 9, 26, 1)) - dayNumber(new Date(2026, 9, 24, 23))).toBe(2);
    expect(Number.isInteger(dayNumber(new Date(2026, 2, 29, 12)))).toBe(true);
  });
});

describe("startOfWeek", () => {
  it("parte dal lunedì", () => {
    // Sabato 12 dicembre 2026 → lunedì 7 dicembre.
    expect(startOfWeek(new Date(2026, 11, 12, 20))).toEqual(new Date(2026, 11, 7));
    // Il lunedì stesso resta lunedì.
    expect(startOfWeek(new Date(2026, 11, 7, 0, 0))).toEqual(new Date(2026, 11, 7));
  });

  it("considera la domenica l'ultimo giorno della settimana", () => {
    // Domenica 13 dicembre 2026 → lunedì 7 dicembre, non il 14.
    expect(startOfWeek(new Date(2026, 11, 13, 23, 59))).toEqual(new Date(2026, 11, 7));
  });

  it("resta corretto nella settimana del cambio d'ora", () => {
    // L'ora legale 2026 inizia domenica 29 marzo: la settimana parte lunedì 23.
    expect(startOfWeek(new Date(2026, 2, 29, 12))).toEqual(new Date(2026, 2, 23));
    // L'ora solare 2026 torna domenica 25 ottobre: la settimana parte lunedì 19.
    expect(startOfWeek(new Date(2026, 9, 25, 12))).toEqual(new Date(2026, 9, 19));
  });

  it("attraversa mesi e anni", () => {
    // Venerdì 1° gennaio 2027 → lunedì 28 dicembre 2026.
    expect(startOfWeek(new Date(2027, 0, 1, 10))).toEqual(new Date(2026, 11, 28));
  });
});

describe("fromDateKey", () => {
  it("dà la mezzanotte locale del giorno, anche nel giorno del cambio d'ora", () => {
    expect(fromDateKey("2026-12-13")).toEqual(new Date(2026, 11, 13));
    expect(fromDateKey("2026-03-29")).toEqual(new Date(2026, 2, 29));
    expect(toDateKey(fromDateKey("2026-10-25"))).toBe("2026-10-25");
  });
});

describe("isFutureDay", () => {
  const now = new Date(2026, 11, 13, 23, 59);

  it("considera futuri solo i giorni dopo oggi", () => {
    expect(isFutureDay("2026-12-14", now)).toBe(true);
    expect(isFutureDay("2026-12-13", now)).toBe(false);
    expect(isFutureDay("2026-11-30", now)).toBe(false);
  });
});

describe("campi data e ora", () => {
  it("scrivono e rileggono data e ora locali al minuto", () => {
    const date = new Date(2026, 11, 3, 7, 5, 42);
    expect(toDateTimeInput(date)).toBe("2026-12-03T07:05");
    expect(parseDateTimeInput("2026-12-03T07:05")).toEqual(new Date(2026, 11, 3, 7, 5));
  });

  it("accettano anche i secondi, che alcuni browser aggiungono", () => {
    expect(parseDateTimeInput("2026-12-03T07:05:09")).toEqual(new Date(2026, 11, 3, 7, 5, 9));
    expect(parseDateTimeInput("2026-12-03T07:05:09.250")).toEqual(new Date(2026, 11, 3, 7, 5, 9));
  });

  it("rifiutano valori vuoti o impossibili", () => {
    expect(parseDateTimeInput("")).toBeNull();
    expect(parseDateTimeInput("2026-02-30T10:00")).toBeNull();
    expect(parseDateTimeInput("2026-12-03T24:00")).toBeNull();
    expect(parseDateTimeInput("3/12/2026 10:00")).toBeNull();
  });
});
