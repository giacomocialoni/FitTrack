/**
 * Foglio di conferma per le azioni importanti o distruttive (eliminare, scartare, sostituire).
 * Uso: `if (await confirm({ title: "Eliminare la scheda?", confirmLabel: "Elimina", destructive: true })) …`
 */

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Azione distruttiva: pulsante rosso. */
  destructive?: boolean;
}

export interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

class ConfirmQueue {
  current = $state.raw<PendingConfirm | null>(null);
}

export const confirmQueue = new ConfirmQueue();

export function confirm(options: ConfirmOptions): Promise<boolean> {
  // Una sola richiesta alla volta: quella precedente vale come annullata.
  confirmQueue.current?.resolve(false);
  return new Promise((resolve) => {
    confirmQueue.current = { ...options, resolve };
  });
}
