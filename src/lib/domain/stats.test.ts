import { describe, expect, it } from "vitest";
import { concludedSession, makePlan, repsEntry } from "../../../tests/builders";
import { greetingFor } from "./greeting";
import {
  periodChange,
  periodSetCounts,
  targetMuscleGroups,
  weeklyStreak,
  workoutsInWeekOf,
} from "./stats";
import type { Session } from "./types";

const bench = "distensioni-manubri-panca-piana";
const plan = makePlan("p", [repsEntry(bench, 3, 10, 20)]);

function sessionsOn(...startedAt: string[]): Session[] {
  return startedAt.map((date, index) => concludedSession(plan, date, { id: `s${index}` }));
}

describe("weeklyStreak (§7.2)", () => {
  // Venerdì 11 dicembre 2026: la settimana in corso parte lunedì 7.
  const now = new Date(2026, 11, 11, 12);

  it("conta le settimane passate di fila con l'obiettivo raggiunto", () => {
    const sessions = sessionsOn(
      "2026-12-08T18:00:00+01:00", // settimana in corso: 1 di 2
      "2026-12-01T18:00:00+01:00", // settimana scorsa: 2
      "2026-12-03T18:00:00+01:00",
      "2026-11-24T18:00:00+01:00", // due settimane fa: 3
      "2026-11-25T18:00:00+01:00",
      "2026-11-27T18:00:00+01:00",
      "2026-11-18T18:00:00+01:00", // tre settimane fa: 1, si interrompe
    );
    expect(weeklyStreak(sessions, 2, now)).toBe(2);
    expect(workoutsInWeekOf(sessions, now)).toBe(1);
  });

  it("aggiunge la settimana in corso solo se l'obiettivo è già raggiunto", () => {
    const sessions = sessionsOn("2026-12-07T08:00:00+01:00", "2026-12-10T18:00:00+01:00", "2026-12-02T18:00:00+01:00", "2026-12-04T18:00:00+01:00");
    expect(weeklyStreak(sessions, 2, now)).toBe(2);
    expect(weeklyStreak(sessions, 3, now)).toBe(0);
  });

  it("si azzera se la settimana scorsa è sotto l'obiettivo", () => {
    const sessions = sessionsOn("2026-11-24T18:00:00+01:00", "2026-11-25T18:00:00+01:00");
    expect(weeklyStreak(sessions, 2, now)).toBe(0);
  });

  it("non conta le sessioni senza serie completate", () => {
    const empty = concludedSession(plan, "2026-12-02T18:00:00+01:00", { id: "x", completeAll: false, status: "partial" });
    const sessions = [...sessionsOn("2026-12-01T18:00:00+01:00"), empty];
    expect(weeklyStreak(sessions, 2, now)).toBe(0);
  });

  it("attraversa le settimane del cambio d'ora", () => {
    const sessions = sessionsOn(
      "2026-03-30T18:00:00+02:00", // settimana del 30 marzo, dopo l'ora legale
      "2026-03-24T18:00:00+01:00", // settimana del 23 marzo, con il cambio domenica 29
      "2026-03-29T10:00:00+02:00",
      "2026-03-17T18:00:00+01:00", // settimana del 16 marzo
    );
    // Settimana in corso (30 marzo) + 23 marzo + 16 marzo; quella del 9 marzo è vuota.
    expect(weeklyStreak(sessions, 1, new Date(2026, 3, 1, 12))).toBe(3);
    const autumn = sessionsOn(
      "2026-10-27T18:00:00+01:00", // settimana del 26 ottobre
      "2026-10-25T10:00:00+01:00", // domenica del ritorno all'ora solare, settimana del 19
      "2026-10-13T18:00:00+02:00", // settimana del 12 ottobre
    );
    expect(weeklyStreak(autumn, 1, new Date(2026, 9, 28, 12))).toBe(3);
  });
});

describe("targetMuscleGroups (§7.8)", () => {
  it("unisce il gruppo principale e i muscoli secondari, anche tramite alias", () => {
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00");
    // Secondari: Tricipiti, Deltoidi anteriori → Spalle.
    expect([...targetMuscleGroups(session.exercises[0]!)].sort()).toEqual(["Petto", "Spalle", "Tricipiti"]);
  });

  it("usa il gruppo salvato per un esercizio non più nel catalogo", () => {
    const session = concludedSession(plan, "2026-12-01T18:00:00+01:00");
    const unknown = { ...session.exercises[0]!, exerciseId: "esercizio-rimosso", group: "Schiena" };
    expect([...targetMuscleGroups(unknown)]).toEqual(["Schiena"]);
  });
});

describe("periodSetCounts e periodChange (§7.8)", () => {
  const today = new Date(2026, 11, 12, 20);

  it("confronta gli ultimi N giorni con gli N precedenti", () => {
    const sessions = sessionsOn(
      "2026-12-12T08:00:00+01:00", // oggi
      "2026-12-06T18:00:00+01:00", // 6 giorni fa: periodo attuale
      "2026-12-05T18:00:00+01:00", // 7 giorni fa: periodo precedente
      "2026-11-29T18:00:00+01:00", // 13 giorni fa: periodo precedente
      "2026-11-28T18:00:00+01:00", // 14 giorni fa: fuori
    );
    expect(periodSetCounts(sessions, "Petto", 7, today)).toEqual({ current: 6, previous: 6 });
    expect(periodSetCounts(sessions, "Spalle", 7, today)).toEqual({ current: 6, previous: 6 });
    expect(periodSetCounts(sessions, "Schiena", 7, today)).toEqual({ current: 0, previous: 0 });
  });

  it("conta solo le serie completate", () => {
    const partial = concludedSession(plan, "2026-12-11T18:00:00+01:00", {
      id: "p",
      status: "partial",
      edit: ([exercise]) => {
        exercise!.sets[0]!.completedAt = null;
      },
    });
    expect(periodSetCounts([partial], "Petto", 7, today)).toEqual({ current: 2, previous: 0 });
  });

  it("esprime la variazione in percentuale, oppure Nuovo o nessuna", () => {
    expect(periodChange(3, 2)).toEqual({ kind: "percent", value: 50 });
    expect(periodChange(1, 3)).toEqual({ kind: "percent", value: -67 });
    expect(periodChange(4, 4)).toEqual({ kind: "percent", value: 0 });
    expect(periodChange(2, 0)).toEqual({ kind: "new" });
    expect(periodChange(0, 0)).toEqual({ kind: "none" });
  });
});

describe("greetingFor (§7.10)", () => {
  it.each([
    [0, "Buonanotte"],
    [4, "Buonanotte"],
    [5, "Buongiorno"],
    [12, "Buongiorno"],
    [13, "Buon pomeriggio"],
    [17, "Buon pomeriggio"],
    [18, "Buonasera"],
    [23, "Buonasera"],
  ])("alle %d: %s", (hour, greeting) => {
    expect(greetingFor(hour)).toBe(greeting);
  });
});
