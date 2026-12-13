import { describe, expect, it } from "vitest";
import type { ImportSummary } from "../data/merge";
import { countLabel, describeImportSummary, describeWeekdays, joinWithAnd } from "./messages";

const none: ImportSummary = {
  plans: 0,
  sessions: 0,
  bodyWeight: 0,
  creatine: 0,
  activeSession: false,
  activeSessionKept: false,
  preferences: 0,
  converted: 0,
};

describe("testi sui dati", () => {
  it("usa singolare e plurale", () => {
    expect(countLabel(1, "scheda", "schede")).toBe("1 scheda");
    expect(countLabel(0, "scheda", "schede")).toBe("0 schede");
    expect(countLabel(6, "scheda", "schede")).toBe("6 schede");
  });

  it("unisce gli elenchi con la e", () => {
    expect(joinWithAnd([])).toBe("");
    expect(joinWithAnd(["a"])).toBe("a");
    expect(joinWithAnd(["a", "b"])).toBe("a e b");
    expect(joinWithAnd(["a", "b", "c"])).toBe("a, b e c");
  });

  it("riassume un'importazione senza le voci a zero", () => {
    expect(describeImportSummary({ ...none, plans: 6, sessions: 151, bodyWeight: 138, creatine: 268 })).toBe(
      "6 schede, 151 allenamenti, 138 pesate e 268 giorni di creatina",
    );
    expect(describeImportSummary({ ...none, plans: 1, activeSession: true, preferences: 1 })).toBe(
      "1 scheda, l'allenamento in corso e un'impostazione",
    );
    expect(describeImportSummary(none)).toBe("nessun dato nuovo");
  });

  it("elenca i giorni da lunedì", () => {
    expect(describeWeekdays([0, 3, 1])).toBe("lun, mer e dom");
    expect(describeWeekdays([])).toBe("nessuno");
  });
});
