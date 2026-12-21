/**
 * Cosa mostra Stats: la vista scelta e le scelte fatte dentro le viste. Restano
 * finché l'app è aperta, così tornando in Stats si ritrova tutto com'era.
 */
import type { WeightPeriod } from "../domain/body-weight";
import type { HistoryFilter } from "../domain/history";
import type { ExercisePeriod } from "../domain/progress";
import type { MuscleGroup } from "../domain/types";

export const statsSections = ["progress", "history", "weight"] as const;
export type StatsSection = (typeof statsSections)[number];

class StatsView {
  section = $state<StatsSection>("progress");
  /** Gruppo dell'analisi; null finché non se ne sceglie uno (si propone il più allenato). */
  group = $state<MuscleGroup | null>(null);
  historyFilter = $state<HistoryFilter>("all");
  /** Mesi dello storico mostrati: se ne aggiungono altri a richiesta. */
  historyMonths = $state(6);
  weightPeriod = $state<WeightPeriod>(30);
  /** Periodo del grafico degli esercizi, uguale per tutti. */
  exercisePeriod = $state<ExercisePeriod>(90);
  /** Gruppo muscolare che filtra l'elenco degli esercizi; null per tutti. */
  exerciseGroup = $state<string | null>(null);
}

export const statsView = new StatsView();
