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
}

export interface ToastOptions {
  tone?: ToastTone;
  /** Per esempio "Annulla". */
  action?: ToastAction;
  durationMs?: number;
}

/** Massimo di messaggi visibili insieme. */
const maxVisible = 3;

class Toaster {
  items = $state.raw<Toast[]>([]);
  #nextId = 1;

  show(message: string, options: ToastOptions = {}): number {
    const id = this.#nextId++;
    const toast: Toast = { id, message, tone: options.tone ?? "neutral", action: options.action };
    this.items = [...this.items.slice(1 - maxVisible), toast];
    const duration = options.durationMs ?? (options.action || toast.tone === "danger" ? 6000 : 3500);
    setTimeout(() => this.dismiss(id), duration);
    return id;
  }

  dismiss(id: number): void {
    this.items = this.items.filter((toast) => toast.id !== id);
  }
}

export const toaster = new Toaster();

export function showToast(message: string, options?: ToastOptions): number {
  return toaster.show(message, options);
}
