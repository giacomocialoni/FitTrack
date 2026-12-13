/** Testi che descrivono i dati: conteggi al singolare o al plurale, riepiloghi di importazioni. */
import type { ImportSummary } from "../data/merge";

/** "1 scheda", "6 schede". */
export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** "a", "a e b", "a, b e c". */
export function joinWithAnd(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? "";
  }
  return `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`;
}

/** Cosa è stato aggiunto da un'importazione o dalla migrazione, senza le voci a zero. */
export function describeImportSummary(summary: ImportSummary): string {
  const parts: string[] = [];
  if (summary.plans > 0) {
    parts.push(countLabel(summary.plans, "scheda", "schede"));
  }
  if (summary.sessions > 0) {
    parts.push(countLabel(summary.sessions, "allenamento", "allenamenti"));
  }
  if (summary.bodyWeight > 0) {
    parts.push(countLabel(summary.bodyWeight, "pesata", "pesate"));
  }
  if (summary.creatine > 0) {
    parts.push(countLabel(summary.creatine, "giorno di creatina", "giorni di creatina"));
  }
  if (summary.activeSession) {
    parts.push("l'allenamento in corso");
  }
  if (summary.preferences > 0) {
    parts.push(summary.preferences === 1 ? "un'impostazione" : `${summary.preferences} impostazioni`);
  }
  return parts.length > 0 ? joinWithAnd(parts) : "nessun dato nuovo";
}

const weekdayShort = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];

/** Giorni della settimana (0 = domenica) in ordine da lunedì: "lun, mer e ven". */
export function describeWeekdays(days: readonly number[]): string {
  const ordered = [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  return ordered.length > 0 ? joinWithAnd(ordered.map((day) => weekdayShort[day] ?? "?")) : "nessuno";
}
