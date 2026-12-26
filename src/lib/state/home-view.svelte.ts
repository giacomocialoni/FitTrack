/**
 * Cosa ricorda la Home finché l'app è aperta: il mese mostrato e il giorno scelto nel calendario,
 * così tornando dal dettaglio di un allenamento si ritrova il giorno che si stava guardando;
 * e le settimane di fila già viste, per festeggiare solo quando aumentano.
 */
import { compareMonths, type MonthRef, monthOf } from "../domain/calendar";
import { fromDateKey, toDateKey } from "../domain/dates";

export class HomeView {
  month = $state<MonthRef>(monthOf(new Date()));
  /** AAAA-MM-GG. */
  selected = $state("");
  /** L'oggi a cui si riferiscono le scelte. */
  #today: string;
  /** Settimane di fila già viste; null finché non se ne sa nulla. */
  #streak: number | null = null;

  constructor(now = new Date()) {
    this.#today = toDateKey(now);
    this.month = monthOf(now);
    this.selected = this.#today;
  }

  /** A mezzanotte, chi guardava oggi passa al nuovo oggi; il resto della scelta resta com'è. */
  follow(todayKey: string): void {
    if (todayKey === this.#today) {
      return;
    }
    if (this.selected === this.#today) {
      this.selected = todayKey;
    }
    if (compareMonths(this.month, monthOf(fromDateKey(this.#today))) === 0) {
      this.month = monthOf(fromDateKey(todayKey));
    }
    this.#today = todayKey;
  }

  /**
   * Ricorda le settimane di fila e dice se sono aumentate dall'ultima volta. La prima volta no:
   * è il punto di partenza.
   */
  noteStreak(streak: number): boolean {
    const before = this.#streak;
    this.#streak = streak;
    return before !== null && streak > before;
  }
}

export const homeView = new HomeView();
