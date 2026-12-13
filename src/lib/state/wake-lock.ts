/**
 * Schermo acceso durante l'allenamento (specifica §4), dove il browser lo permette.
 * Il sistema rilascia il blocco quando l'app va in background: al ritorno lo si chiede
 * di nuovo. Restituisce la funzione che lo rilascia.
 */
export function keepScreenAwake(): () => void {
  if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
    return () => undefined;
  }
  let sentinel: WakeLockSentinel | null = null;
  let active = true;

  const request = async () => {
    if (!active || document.visibilityState !== "visible" || (sentinel && !sentinel.released)) {
      return;
    }
    try {
      const granted = await navigator.wakeLock.request("screen");
      if (active) {
        sentinel = granted;
      } else {
        await granted.release();
      }
    } catch {
      // Non concesso, per esempio con il risparmio energetico: lo schermo si spegne come sempre.
    }
  };

  const onVisibilityChange = () => void request();
  document.addEventListener("visibilitychange", onVisibilityChange);
  void request();

  return () => {
    active = false;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    void sentinel?.release().catch(() => undefined);
    sentinel = null;
  };
}
