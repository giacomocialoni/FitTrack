import { exerciseCatalog } from "./catalog-data";
import type { Exercise, MuscleGroup } from "./types";

export { exerciseCatalog };

const exercisesById: ReadonlyMap<string, Exercise> = new Map(
  exerciseCatalog.map((exercise) => [exercise.id, exercise]),
);

export function getExercise(id: string): Exercise | undefined {
  return exercisesById.get(id);
}

/** Carico iniziale suggerito in base all'attrezzatura (specifica §5.1). */
export function startingWeightKg(exercise: Exercise): number {
  if (exercise.measure === "cardio") {
    return 0;
  }
  const equipment = exercise.equipment.join(" ").toLocaleLowerCase("it-IT");
  if (equipment.includes("bilanciere da 10 kg")) {
    return 10;
  }
  if (equipment.includes("manubri da 2 kg") || equipment.includes("manubrio da 2 kg")) {
    return 2;
  }
  return 0;
}

/** Un esercizio è a corpo libero se la sua attrezzatura comprende "Peso corporeo". */
export function isBodyweight(exercise: Exercise): boolean {
  return exercise.equipment.some((item) =>
    item.toLocaleLowerCase("it-IT").includes("peso corporeo"),
  );
}

/** Testo senza accenti e in minuscolo: "Pànca" e "PANCA" trovano entrambi "panca". */
export function normalizeSearchText(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("it-IT");
}

const searchIndex = exerciseCatalog.map((exercise) => ({
  exercise,
  text: normalizeSearchText(`${exercise.name} ${exercise.primaryMuscle} ${exercise.group}`),
}));

/**
 * Ricerca nel catalogo (§6.5), nell'ordine del catalogo: ogni parola scritta deve comparire
 * nel nome, nel muscolo principale o nel gruppo. Il gruppo, se indicato, filtra.
 */
export function searchExercises(query: string, group: MuscleGroup | null = null): Exercise[] {
  const words = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  return searchIndex
    .filter(
      ({ exercise, text }) =>
        (group === null || exercise.group === group) && words.every((word) => text.includes(word)),
    )
    .map(({ exercise }) => exercise);
}

/** Quanti esercizi ha ogni gruppo muscolare, per i filtri. */
export function countByGroup(exercises: readonly Exercise[]): Map<MuscleGroup, number> {
  const counts = new Map<MuscleGroup, number>();
  for (const exercise of exercises) {
    counts.set(exercise.group, (counts.get(exercise.group) ?? 0) + 1);
  }
  return counts;
}
