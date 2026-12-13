/** Dati di prova per l'anteprima di sviluppo. */
import { parseImportText } from "../lib/data/formats";
import type { ImportPayload } from "../lib/data/merge";
import { proposedPlanExercise } from "../lib/domain/plans";
import type { Plan } from "../lib/domain/types";

/** Il backup demo della v1: un anno di allenamenti, pesate e creatina. */
export async function loadDemoPayload(): Promise<ImportPayload> {
  const { default: text } = await import("../../tests/fixtures/fitbro-demo-year.json?raw");
  return parseImportText(text);
}

/** Scheda di riserva per l'allenamento di prova, quando non ce n'è nessuna. */
export function fallbackPlan(): Plan {
  return {
    id: "scheda-di-prova",
    name: "Scheda di prova",
    description: "",
    category: "full-body",
    exercises: ["distensioni-manubri-panca-piana", "rematore-manubrio-appoggiato", "plank"].map((exerciseId) =>
      proposedPlanExercise(exerciseId, []),
    ),
  };
}
