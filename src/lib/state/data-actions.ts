/** Dati e backup (specifica §6.10 e §8.1). */
import { backupFileName, createBackup, toJsonText } from "../data/formats";
import { dayNumber } from "../domain/dates";
import { downloadText } from "../ui/download";
import { showToast } from "../ui/toast.svelte";
import { type AppState, app, hasData } from "./app.svelte";

/** Dopo quanti giorni dall'ultimo backup si invita a farne uno nuovo. */
export const backupReminderDays = 30;

/** Vero se ci sono dati e il backup manca, o è più vecchio di `backupReminderDays` giorni. */
export function isBackupDue(lastBackupAt: string | null, withData: boolean, now: Date): boolean {
  if (!withData) {
    return false;
  }
  if (lastBackupAt === null) {
    return true;
  }
  return dayNumber(now) - dayNumber(new Date(lastBackupAt)) >= backupReminderDays;
}

export interface DataActionsOptions {
  /** Salva un file: nell'app lo scarica (su iPhone apre la condivisione), nei test lo raccoglie. */
  download?: (fileName: string, text: string) => void;
  now?: () => Date;
}

export class DataActions {
  readonly #app: AppState;
  readonly #download: (fileName: string, text: string) => void;
  readonly #now: () => Date;

  constructor(appState: AppState, options: DataActionsOptions = {}) {
    this.#app = appState;
    this.#download = options.download ?? ((fileName, text) => downloadText(fileName, text));
    this.#now = options.now ?? (() => new Date());
  }

  get backupDue(): boolean {
    return isBackupDue(this.#app.preferences.lastBackupAt, hasData(this.#app.data), this.#now());
  }

  /** Esporta tutti i dati in un file e ricorda quando, per l'invito ai backup regolari. */
  async exportBackup(): Promise<boolean> {
    const now = this.#now();
    this.#download(backupFileName(now), toJsonText(createBackup(this.#app.data, now)));
    if (!(await this.#app.updatePreferences({ lastBackupAt: now.toISOString() }))) {
      return false;
    }
    showToast("Backup esportato.", { tone: "success" });
    return true;
  }
}

export const dataActions = new DataActions(app);
