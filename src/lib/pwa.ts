/** Ogni quanto, al massimo, l'app chiede al server se esiste una nuova versione. */
const updateCheckIntervalMs = 60 * 60 * 1000;

export type PwaOptions = {
  /** Vero quando un aggiornamento disturberebbe, per esempio durante un allenamento. */
  isBusy: () => boolean;
};

/**
 * Registra il service worker e gestisce gli aggiornamenti.
 *
 * Una nuova versione viene scaricata in background e resta in attesa. Si attiva
 * solo quando l'app va in background e non c'è nulla in corso: chi si allena non
 * viene mai interrotto, e alla riapertura trova già la versione nuova.
 *
 * Usa direttamente le API del browser invece di workbox-window: quella libreria
 * tratta come "esterni" gli aggiornamenti trovati più di un minuto dopo l'avvio e,
 * dopo il primo, smette di ascoltarne altri. Su iPhone l'app installata resta
 * aperta per ore, quindi qui ogni controllo rilegge lo stato del service worker.
 */
export function initPwa({ isBusy }: PwaOptions): void {
  if (import.meta.env.DEV || !("serviceWorker" in navigator)) {
    return;
  }

  let registration: ServiceWorkerRegistration | undefined;
  let lastCheck = Date.now();
  let reloadOnControllerChange = false;

  // Ricarica solo dopo un aggiornamento chiesto da qui, non quando il service worker
  // prende il controllo per conto suo (prima installazione o passaggio dalla v1).
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadOnControllerChange) {
      window.location.reload();
    }
  });

  function applyUpdateIfIdle(): void {
    const waiting = registration?.waiting;
    // Senza un controller è la prima installazione: non c'è una versione da sostituire.
    if (!waiting || !navigator.serviceWorker.controller) {
      return;
    }
    if (document.visibilityState !== "hidden" || isBusy()) {
      return;
    }
    reloadOnControllerChange = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
  }

  function watch(swRegistration: ServiceWorkerRegistration): void {
    registration = swRegistration;
    swRegistration.addEventListener("updatefound", () => {
      const installing = swRegistration.installing;
      installing?.addEventListener("statechange", () => {
        if (installing.state === "installed") {
          applyUpdateIfIdle();
        }
      });
    });
    applyUpdateIfIdle();
  }

  // L'app installata resta aperta a lungo senza nuove navigazioni:
  // quando torna in primo piano controlla se c'è una versione nuova.
  function checkForUpdate(): void {
    if (!registration || Date.now() - lastCheck < updateCheckIntervalMs) {
      return;
    }
    lastCheck = Date.now();
    registration.update().catch(() => {
      // Offline o server irraggiungibile: si riproverà al prossimo ritorno in primo piano.
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkForUpdate();
    } else {
      applyUpdateIfIdle();
    }
  });

  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker
    .register(`${base}service-worker.js`, { scope: base, updateViaCache: "none" })
    .then(watch)
    .catch((error: unknown) => {
      console.error("Registrazione del service worker non riuscita.", error);
    });
}
