/**
 * Il calendario della Home: mese mostrato e giorno scelto. Restano finché l'app è aperta,
 * così tornando dal dettaglio di un allenamento si ritrova il giorno che si stava guardando.
 */
import { compareMonths, type MonthRef, monthOf } from "../domain/calendar";
import { fromDateKey, toDateKey } from "../domain/dates";

export class HomeView {
  month = $state<MonthRef>(monthOf(new Date()));
  /** AAAA-MM-GG. */
  selected = $state("");
  /** L'oggi a cui si riferiscono le scelte. */
  #today: string;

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
}

export const homeView = new HomeView();
