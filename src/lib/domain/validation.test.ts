import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry, timeEntry } from "../../../tests/builders";
import { createSessionFromPlan } from "./plans";
import {
  ValidationError,
  parseActiveSession,
  parseBodyWeightEntry,
  parseCreatineDates,
  parsePlan,
  parsePlanList,
  parseSession,
  parseSessionList,
  parseStoredPreferences,
} from "./validation";

const bench = "distensioni-manubri-panca-piana";

function filePlan(exercises: unknown[], extra: Record<string, unknown> = {}) {
  return { id: "p1", name: "Full body", description: "", exercises, ...extra };
}

describe("parsePlan", () => {
  it("legge una scheda nel formato dei file, prendendo il tipo di misura dal catalogo", () => {
    const plan = parsePlan(
      filePlan([
        { id: "e1", exerciseId: bench, sets: 3, reps: 10, weightKg: 2, restSeconds: 90 },
        { id: "e2", exerciseId: "plank", sets: 3, durationSeconds: 30, restSeconds: 60 },
        { id: "e3", exerciseId: "camminata-tapis-roulant", sets: 1, durationSeconds: 1200, weightKg: 5, restSeconds: 0 },
      ], { category: "full-body", extra: "ignorato" }),
      "Scheda 1",
    );
    expect(plan).toEqual({
      id: "p1",
      name: "Full body",
      description: "",
      category: "full-body",
      exercises: [
        { id: "e1", exerciseId: bench, measure: "reps", sets: 3, reps: 10, weightKg: 2, restSeconds: 90 },
        { id: "e2", exerciseId: "plank", measure: "time", sets: 3, durationSeconds: 30, weightKg: 0, restSeconds: 60 },
        { id: "e3", exerciseId: "camminata-tapis-roulant", measure: "cardio", sets: 1, durationSeconds: 1200, restSeconds: 0 },
      ],
    });
  });

  it("usa Generica e una descrizione vuota se mancano", () => {
    const plan = parsePlan(
      { id: "p", name: "A", exercises: [{ id: "e", exerciseId: bench, sets: 1, reps: 1, weightKg: 0, restSeconds: 0 }] },
      "Scheda 1",
    );
    expect(plan.category).toBe("generic");
    expect(plan.description).toBe("");
  });

  it("rifiuta un esercizio che non è nel catalogo, nominandolo", () => {
    expect(() =>
      parsePlan(filePlan([{ id: "e", exerciseId: "panca-volante", sets: 3, reps: 10, weightKg: 0, restSeconds: 60 }]), "Scheda 1"),
    ).toThrow("Scheda «Full body», esercizio 1: l'esercizio «panca-volante» non esiste nel catalogo.");
  });

  it("dice quale campo di quale esercizio è fuori dai limiti", () => {
    expect(() =>
      parsePlan(filePlan([{ id: "e", exerciseId: bench, sets: 3, reps: 101, weightKg: 2, restSeconds: 90 }]), "Scheda 1"),
    ).toThrow(
      "Scheda «Full body», esercizio 1 (Distensioni manubri su panca piana): numero di ripetizioni non valido, deve essere un numero intero tra 1 e 100.",
    );
    expect(() =>
      parsePlan(filePlan([{ id: "e", exerciseId: "plank", sets: 3, durationSeconds: 4, restSeconds: 60 }]), "Scheda 1"),
    ).toThrow("durata in secondi non valida, deve essere un numero intero tra 5 e 3600");
    expect(() =>
      parsePlan(filePlan([{ id: "e", exerciseId: "camminata-tapis-roulant", sets: 1, durationSeconds: 30, restSeconds: 0 }]), "Scheda 1"),
    ).toThrow("tra 60 e 10800");
    expect(() =>
      parsePlan(filePlan([{ id: "e", exerciseId: bench, sets: 3, reps: 10, weightKg: 600, restSeconds: 90 }]), "Scheda 1"),
    ).toThrow("carico non valido");
  });

  it("chiede la durata, non le ripetizioni, agli esercizi a tempo", () => {
    expect(() =>
      parsePlan(filePlan([{ id: "e", exerciseId: "plank", sets: 3, reps: 30, restSeconds: 60 }]), "Scheda 1"),
    ).toThrow("durata in secondi");
  });

  it("rifiuta un tipo di misura diverso dal catalogo", () => {
    expect(() =>
      parsePlan(filePlan([{ ...timeEntry("plank", 3, 30), measure: "reps" }]), "Scheda 1"),
    ).toThrow("il tipo di misura deve essere «time»");
  });

  it("controlla nome, descrizione, categoria ed esercizi", () => {
    const entry = repsEntry(bench, 3, 10, 2);
    expect(() => parsePlan(filePlan([entry], { name: "  " }), "Scheda 2")).toThrow("Scheda 2: il nome è obbligatorio.");
    expect(() => parsePlan(filePlan([entry], { name: "N".repeat(61) }), "Scheda 2")).toThrow("supera i 60 caratteri");
    expect(() => parsePlan(filePlan([entry], { description: "D".repeat(241) }), "Scheda 2")).toThrow("al massimo 240 caratteri");
    expect(() => parsePlan(filePlan([entry], { category: "yoga" }), "Scheda 2")).toThrow("categoria «yoga» non valida");
    expect(() => parsePlan(filePlan([]), "Scheda 2")).toThrow("serve almeno un esercizio");
    expect(() => parsePlan(filePlan([entry, entry]), "Scheda 2")).toThrow("due esercizi hanno lo stesso id");
  });

  it("accetta lo stesso esercizio due volte con id diversi: è l'editor a chiedere di toglierlo", () => {
    const plan = parsePlan(filePlan([repsEntry(bench, 3, 10, 2), { ...repsEntry(bench, 2, 8, 4), id: "altro" }]), "Scheda 1");
    expect(plan.exercises).toHaveLength(2);
  });

  it("rifiuta due schede con lo stesso id", () => {
    const plan = makePlan("p", [repsEntry(bench, 3, 10, 2)]);
    expect(() => parsePlanList([plan, plan])).toThrow("due schede hanno lo stesso id");
  });
});

describe("parseSession", () => {
  const plan = makePlan("p", [repsEntry(bench, 3, 10, 20), timeEntry("plank", 2, 30)]);

  it("rilegge senza modifiche una sessione valida", () => {
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00");
    expect(parseSession(structuredClone(session), "Sessione 1")).toEqual(session);
  });

  it("chiede la percentuale alle sessioni concluse e la toglie a quelle attive", () => {
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00");
    expect(() => parseSession({ ...session, completionPercent: null }, "Sessione 1")).toThrow("percentuale di completamento");
    const active = createSessionFromPlan(plan, Date.now());
    expect(parseActiveSession({ ...active, completionPercent: 50 })?.completionPercent).toBeNull();
  });

  it("ammette un allenamento libero appena iniziato, senza esercizi", () => {
    const active = { ...createSessionFromPlan(plan, Date.now()), planId: null, planName: "Allenamento libero", exercises: [] };
    expect(parseActiveSession(active)?.exercises).toEqual([]);
    expect(() => parseSession({ ...active, status: "completed", completionPercent: 0 }, "Sessione 1")).toThrow(
      "elenco degli esercizi non valido",
    );
  });

  it("controlla i valori delle serie", () => {
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00");
    const broken = structuredClone(session) as unknown as { exercises: { sets: Record<string, unknown>[] }[] };
    broken.exercises[0]!.sets[1]!.rir = 11;
    expect(() => parseSession(broken, "Sessione 3")).toThrow("Sessione 3, esercizio 1, serie 2: RIR non valido");
  });

  it("accetta il timer della serie solo su un esercizio a durata", () => {
    const active = createSessionFromPlan(plan, Date.now());
    const timer = { entryId: active.exercises[1]!.id, setIndex: 0, targetSeconds: 30, elapsedMs: 1500, runningSince: null };
    expect(parseActiveSession({ ...active, setTimer: timer })?.setTimer).toEqual(timer);
    expect(() => parseActiveSession({ ...active, setTimer: { ...timer, entryId: active.exercises[0]!.id } })).toThrow(
      "non è a durata",
    );
  });

  it("tiene nello storico solo sessioni concluse, con id diversi", () => {
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00");
    expect(() => parseSessionList([session, session])).toThrow("due sessioni hanno lo stesso id");
    expect(() => parseSessionList([createSessionFromPlan(plan, Date.now())])).toThrow("solo sessioni concluse");
  });
});

describe("altri dati", () => {
  it("controlla le misure di peso", () => {
    const entry = { id: "w", measuredAt: "2026-12-01T07:30:00+01:00", weightKg: 76.4 };
    expect(parseBodyWeightEntry(entry, "Misura 1")).toEqual(entry);
    expect(() => parseBodyWeightEntry({ ...entry, weightKg: 0 }, "Misura 1")).toThrow("peso non valido");
    expect(() => parseBodyWeightEntry({ ...entry, measuredAt: "ieri" }, "Misura 1")).toThrow("data della misura");
  });

  it("ordina i giorni della creatina e rifiuta doppioni o date impossibili", () => {
    expect(parseCreatineDates(["2026-12-02", "2026-12-01"])).toEqual(["2026-12-01", "2026-12-02"]);
    expect(() => parseCreatineDates(["2026-12-01", "2026-12-01"])).toThrow("giorni ripetuti");
    expect(() => parseCreatineDates(["2026-02-30"])).toThrow("«2026-02-30» non è valido");
  });

  it("legge solo le preferenze impostate", () => {
    expect(parseStoredPreferences(undefined)).toEqual({});
    expect(parseStoredPreferences({ weeklyGoal: 4, restDays: [6, 0] })).toEqual({ weeklyGoal: 4, restDays: [0, 6] });
    expect(() => parseStoredPreferences({ weeklyGoal: 8 })).toThrow("obiettivo settimanale");
    expect(() => parseStoredPreferences({ appearance: "blu" })).toThrow("aspetto non valido");
    expect(() => parseStoredPreferences({ restDays: [1, 1] })).toThrow("giorni di riposo");
  });

  it("usa ValidationError", () => {
    expect(() => parseCreatineDates("x")).toThrow(ValidationError);
  });
});
