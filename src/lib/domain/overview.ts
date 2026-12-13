/** I numeri della panoramica di oggi (specifica §6.1, con le regole di §7.1 e §7.2). */
import { dayNumber } from "./dates";
import { countsAsWorkout } from "./sessions";
import { weeklyStreak, workoutsInWeekOf } from "./stats";
import type { Session } from "./types";

export interface Overview {
  /** Allenamenti della settimana in corso rispetto all'obiettivo. */
  week: { done: number; goal: number; reached: boolean };
  /** Settimane consecutive con l'obiettivo raggiunto. */
  streak: number;
  /** Allenamenti del mese in corso. */
  month: number;
  /** Giorni dall'ultimo allenamento: 0 oggi, 1 ieri; null se non ce n'è ancora nessuno. */
  daysSinceLast: number | null;
}

export function overview(sessions: readonly Session[], weeklyGoal: number, now: Date): Overview {
  const goal = Math.max(1, weeklyGoal);
  const done = workoutsInWeekOf(sessions, now);
  let month = 0;
  let lastDay: number | null = null;
  for (const session of sessions) {
    if (!countsAsWorkout(session)) {
      continue;
    }
    const start = new Date(session.startedAt);
    if (start.getFullYear() === now.getFullYear() && start.getMonth() === now.getMonth()) {
      month += 1;
    }
    const day = dayNumber(start);
    lastDay = lastDay === null ? day : Math.max(lastDay, day);
  }
  return {
    week: { done, goal, reached: done >= goal },
    streak: weeklyStreak(sessions, goal, now),
    month,
    // Un orologio indietro non deve dare "tra 2 giorni": il minimo è oggi.
    daysSinceLast: lastDay === null ? null : Math.max(0, dayNumber(now) - lastDay),
  };
}
