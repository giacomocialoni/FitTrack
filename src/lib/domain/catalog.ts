import { exerciseCatalog } from "./catalog-data";
import type { Exercise } from "./types";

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
