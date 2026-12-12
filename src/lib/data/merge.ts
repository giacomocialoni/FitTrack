/**
 * Unione dei dati importati con quelli presenti (specifica §8.4): si aggiunge,
 * non si sostituisce mai. I dati già presenti hanno sempre la precedenza.
 */
import type {
  AppData,
  BodyWeightEntry,
  Plan,
  Session,
  StoredPreferences,
} from "../domain/types";

/** Dati letti da un file (o dalla v1), già convertiti nel modello v2 e controllati. */
export interface ImportPayload {
  kind: "backup" | "plans";
  plans: Plan[];
  sessions: Session[];
  activeSession: Session | null;
  bodyWeight: BodyWeightEntry[];
  creatine: string[];
  preferences: StoredPreferences;
  /** Voci convertite da ripetizioni a durata (§8.6). */
  converted: number;
}

export interface ImportSummary {
  plans: number;
  sessions: number;
  bodyWeight: number;
  creatine: number;
  /** Importato l'allenamento in corso del file. */
  activeSession: boolean;
  /** Il file aveva un allenamento in corso, ma sul dispositivo ce n'era già uno. */
  activeSessionKept: boolean;
  /** Preferenze impostate dal file, perché qui non lo erano ancora. */
  preferences: number;
  converted: number;
}

export interface MergeResult {
  data: AppData;
  added: {
    plans: Plan[];
    sessions: Session[];
    bodyWeight: BodyWeightEntry[];
    creatine: string[];
    activeSession: Session | null;
    preferences: StoredPreferences;
  };
  summary: ImportSummary;
}

/** La data dell'ultimo backup riguarda il dispositivo che l'ha esportato: non si importa. */
const importablePreferences = ["appearance", "weeklyGoal", "restDays", "restAlert", "keepScreenOn"] as const;

function copyPreference<K extends keyof StoredPreferences>(
  target: StoredPreferences,
  source: StoredPreferences,
  key: K,
): void {
  target[key] = source[key];
}

export function sortSessions(sessions: Session[]): Session[] {
  return sessions.sort(
    (first, second) =>
      Date.parse(first.startedAt) - Date.parse(second.startedAt) || first.id.localeCompare(second.id),
  );
}

export function sortBodyWeight(entries: BodyWeightEntry[]): BodyWeightEntry[] {
  return entries.sort(
    (first, second) =>
      Date.parse(first.measuredAt) - Date.parse(second.measuredAt) || first.id.localeCompare(second.id),
  );
}

export function mergeImport(current: AppData, payload: ImportPayload): MergeResult {
  const planIds = new Set(current.plans.map((plan) => plan.id));
  const plans = payload.plans.filter((plan) => !planIds.has(plan.id));

  const sessionIds = new Set(current.sessions.map((session) => session.id));
  if (current.activeSession) {
    sessionIds.add(current.activeSession.id);
  }
  const sessions = payload.sessions.filter((session) => !sessionIds.has(session.id));

  const weightIds = new Set(current.bodyWeight.map((entry) => entry.id));
  const bodyWeight = payload.bodyWeight.filter((entry) => !weightIds.has(entry.id));

  const creatineDates = new Set(current.creatine);
  const creatine = payload.creatine.filter((date) => !creatineDates.has(date));

  let activeSession: Session | null = null;
  const incomingActive = payload.activeSession;
  const activeSessionKept =
    incomingActive !== null && current.activeSession !== null && incomingActive.id !== current.activeSession.id;
  if (
    incomingActive &&
    !current.activeSession &&
    !sessionIds.has(incomingActive.id) &&
    !sessions.some((session) => session.id === incomingActive.id)
  ) {
    activeSession = incomingActive;
  }

  const preferences: StoredPreferences = {};
  for (const key of importablePreferences) {
    if (current.preferences[key] === undefined && payload.preferences[key] !== undefined) {
      copyPreference(preferences, payload.preferences, key);
    }
  }

  return {
    data: {
      plans: [...current.plans, ...plans],
      sessions: sortSessions([...current.sessions, ...sessions]),
      activeSession: current.activeSession ?? activeSession,
      bodyWeight: sortBodyWeight([...current.bodyWeight, ...bodyWeight]),
      creatine: [...current.creatine, ...creatine].sort(),
      preferences: { ...current.preferences, ...preferences },
    },
    added: { plans, sessions, bodyWeight, creatine, activeSession, preferences },
    summary: {
      plans: plans.length,
      sessions: sessions.length,
      bodyWeight: bodyWeight.length,
      creatine: creatine.length,
      activeSession: activeSession !== null,
      activeSessionKept,
      preferences: Object.keys(preferences).length,
      converted: payload.converted,
    },
  };
}

/** Vero se l'importazione non ha aggiunto nulla. */
export function isEmptySummary(summary: ImportSummary): boolean {
  return (
    summary.plans + summary.sessions + summary.bodyWeight + summary.creatine + summary.preferences === 0 &&
    !summary.activeSession
  );
}
