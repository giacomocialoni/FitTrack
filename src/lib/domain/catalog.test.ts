import { describe, expect, it } from "vitest";
import {
  countByGroup,
  exerciseCatalog,
  getExercise,
  isBodyweight,
  searchExercises,
  startingWeightKg,
} from "./catalog";
import { muscleGroups } from "./types";

/** Appendice A della specifica: gruppo, id, misura, carico iniziale, corpo libero. */
const appendixA: [string, string, "reps" | "time" | "cardio", number, boolean][] = [
  ["Petto", "distensioni-manubri-panca-piana", "reps", 2, false],
  ["Petto", "distensioni-manubri-panca-inclinata", "reps", 2, false],
  ["Petto", "piegamenti-sulle-braccia", "reps", 0, true],
  ["Petto", "panca-piana-bilanciere", "reps", 10, false],
  ["Petto", "panca-inclinata-bilanciere", "reps", 10, false],
  ["Petto", "aperture-manubri-panca-piana", "reps", 2, false],
  ["Schiena", "trazioni-prone", "reps", 0, true],
  ["Schiena", "trazioni-supine", "reps", 0, true],
  ["Schiena", "rematore-bilanciere", "reps", 10, false],
  ["Schiena", "rematore-manubrio-appoggiato", "reps", 2, false],
  ["Schiena", "pullover-manubrio-panca", "reps", 2, false],
  ["Spalle", "spinta-manubri-sopra-testa", "reps", 2, false],
  ["Spalle", "alzate-laterali", "reps", 2, false],
  ["Spalle", "aperture-posteriori-panca-inclinata", "reps", 2, false],
  ["Spalle", "arnold-press-manubri", "reps", 2, false],
  ["Bicipiti", "curl-manubri", "reps", 2, false],
  ["Bicipiti", "curl-bilanciere", "reps", 10, false],
  ["Bicipiti", "curl-martello-manubri", "reps", 2, false],
  ["Tricipiti", "piegamenti-presa-stretta", "reps", 0, true],
  ["Tricipiti", "estensione-tricipiti-sopra-testa", "reps", 2, false],
  ["Addome", "plank", "time", 0, true],
  ["Addome", "dead-bug", "reps", 0, true],
  ["Addome", "sollevamento-ginocchia-appeso", "reps", 0, true],
  ["Quadricipiti", "squat-corpo-libero", "reps", 0, true],
  ["Quadricipiti", "bulgarian-split-squat", "reps", 2, true],
  ["Quadricipiti", "affondo-indietro-corpo-libero", "reps", 0, true],
  ["Quadricipiti", "squat-sumo-corpo-libero", "reps", 0, true],
  ["Femorali", "stacco-rumeno-bilanciere", "reps", 10, false],
  ["Femorali", "stacco-rumeno-monopodalico", "reps", 2, false],
  ["Femorali", "stacco-da-terra-bilanciere", "reps", 10, false],
  ["Glutei", "hip-thrust-corpo-libero", "reps", 2, true],
  ["Glutei", "ponte-glutei", "reps", 0, true],
  ["Polpacci", "sollevamento-polpacci", "reps", 0, true],
  ["Polpacci", "sollevamento-polpacci-monopodalico", "reps", 0, true],
  ["Condizionamento", "camminata-tapis-roulant", "cardio", 0, false],
];

describe("catalogo", () => {
  it("contiene i 35 esercizi dell'Appendice A, con id unici", () => {
    expect(exerciseCatalog).toHaveLength(35);
    const ids = exerciseCatalog.map((exercise) => exercise.id);
    expect(new Set(ids).size).toBe(35);
    expect([...ids].sort()).toEqual(appendixA.map(([, id]) => id).sort());
  });

  it.each(appendixA)("%s · %s: misura %s, carico iniziale %d kg, corpo libero %s", (group, id, measure, weight, bodyweight) => {
    const exercise = getExercise(id);
    expect(exercise).toBeDefined();
    if (!exercise) {
      return;
    }
    expect(exercise.group).toBe(group);
    expect(exercise.measure).toBe(measure);
    expect(startingWeightKg(exercise)).toBe(weight);
    expect(isBodyweight(exercise)).toBe(bodyweight);
  });

  it("usa solo gli 11 gruppi muscolari", () => {
    for (const exercise of exerciseCatalog) {
      expect(muscleGroups).toContain(exercise.group);
    }
  });

  it("ha testi completi per ogni esercizio", () => {
    for (const exercise of exerciseCatalog) {
      expect(exercise.name.length).toBeGreaterThan(0);
      expect(exercise.description.length).toBeGreaterThan(0);
      expect(exercise.technique.length).toBeGreaterThan(0);
      expect(exercise.commonMistakes.length).toBeGreaterThan(0);
      expect(exercise.equipment.length).toBeGreaterThan(0);
    }
  });

  it("punta a immagini che esistono, e le usa tutte", () => {
    const files = new Set(
      Object.keys(import.meta.glob("../../../public/exercises/*.webp")).map((path) =>
        path.replace("../../../public/", ""),
      ),
    );
    const used = exerciseCatalog.flatMap((exercise) => [...exercise.images]);
    for (const image of used) {
      expect(files, image).toContain(image);
    }
    expect(new Set(used)).toEqual(files);
  });

  it("restituisce undefined per un id sconosciuto", () => {
    expect(getExercise("non-esiste")).toBeUndefined();
  });
});

describe("ricerca nel catalogo", () => {
  const names = (query: string, group: Parameters<typeof searchExercises>[1] = null) =>
    searchExercises(query, group).map((exercise) => exercise.id);

  it("senza testo né gruppo restituisce tutto il catalogo, nel suo ordine", () => {
    expect(names("")).toEqual(exerciseCatalog.map((exercise) => exercise.id));
  });

  it("ignora maiuscole e accenti e vuole tutte le parole, in qualunque ordine", () => {
    expect(names("CURL MANUBRI")).toEqual(names("manubri curl"));
    expect(names("curl manubri")).toContain("curl-manubri");
    expect(names("pànca  piana")).toEqual(names("panca piana"));
    expect(names("panca piana").length).toBeGreaterThan(0);
    expect(names("panca zzz")).toEqual([]);
  });

  it("cerca anche nel muscolo principale e nel gruppo, e filtra per gruppo", () => {
    expect(names("petto").length).toBe(names("", "Petto").length);
    expect(searchExercises("", "Petto").every((exercise) => exercise.group === "Petto")).toBe(true);
    expect(names("curl", "Petto")).toEqual([]);
  });

  it("conta gli esercizi di ogni gruppo", () => {
    const counts = countByGroup(exerciseCatalog);
    expect([...counts.values()].reduce((sum, count) => sum + count, 0)).toBe(exerciseCatalog.length);
    expect(counts.get("Petto")).toBe(6);
  });
});
