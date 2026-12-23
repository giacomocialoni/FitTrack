/** Messaggi brevi in basso: conferme ("Serie salvata") ed errori di salvataggio. */

export type ToastTone = "neutral" | "success" | "danger";

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  /** Piccolo e con i colori della pagina: per le conferme frequenti, che non devono coprire. */
  compact: boolean;
  scope?: string;
}

export interface ToastOptions {
  tone?: ToastTone;
  /** Per esempio "Annulla". */
  action?: ToastAction;
  durationMs?: number;
  compact?: boolean;
  /**
   * La schermata a cui appartiene il messaggio. Se ne vede uno alla volta: il nuovo prende il
   * posto del precedente. Uscendo dalla schermata sparisce (dismissScope).
   */
  scope?: string;
}

/** Massimo di messaggi visibili insieme. */
const maxVisible = 3;

class Toaster {
  items = $state.raw<Toast[]>([]);
  #nextId = 1;

  show(message: string, options: ToastOptions = {}): number {
    const id = this.#nextId++;
    const toast: Toast = {
      id,
      message,
      tone: options.tone ?? "neutral",
      action: options.action,
      compact: options.compact ?? false,
      scope: options.scope,
    };
    const others = toast.scope === undefined ? this.items : this.items.filter((item) => item.scope !== toast.scope);
    this.items = [...others.slice(1 - maxVisible), toast];
    const duration = options.durationMs ?? (options.action || toast.tone === "danger" ? 6000 : 3500);
    setTimeout(() => this.dismiss(id), duration);
    return id;
  }

  dismiss(id: number): void {
    this.items = this.items.filter((toast) => toast.id !== id);
  }

  /** Toglie i messaggi di una schermata, per esempio quando la si chiude. */
  dismissScope(scope: string): void {
    if (this.items.some((toast) => toast.scope === scope)) {
      this.items = this.items.filter((toast) => toast.scope !== scope);
    }
  }
}

export const toaster = new Toaster();

export function showToast(message: string, options?: ToastOptions): number {
  return toaster.show(message, options);
}
