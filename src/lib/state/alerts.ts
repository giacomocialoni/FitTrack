/**
 * Avviso sonoro di fine recupero e di fine serie a tempo (specifica §6.6): due toni,
 * più la vibrazione dove esiste (su iPhone no).
 *
 * Limiti di iPhone, dichiarati e non aggirati (specifica §4):
 * - l'audio suona solo dopo che un tocco l'ha "sbloccato": per questo `prepareSound`
 *   si chiama nei gestori dei tocchi;
 * - con l'app in background o lo schermo bloccato il codice si ferma;
 * - con l'interruttore laterale su silenzioso iOS non lo fa suonare.
 * In tutti questi casi resta l'avviso visivo.
 */

let context: AudioContext | null = null;

function audioContextClass(): typeof AudioContext | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

/** Da chiamare durante un tocco: crea o risveglia l'audio, così l'avviso potrà suonare dopo. */
export function prepareSound(): void {
  if (context?.state === "running") {
    return;
  }
  const Context = audioContextClass();
  if (!Context) {
    return;
  }
  try {
    context ??= new Context();
    void context.resume().catch(() => undefined);
    // Un suono vuoto e brevissimo: su iPhone completa lo sblocco.
    const source = context.createBufferSource();
    source.buffer = context.createBuffer(1, 1, 22_050);
    source.connect(context.destination);
    source.start();
  } catch {
    // Senza audio resta l'avviso visivo.
  }
}

function tone(audio: AudioContext, frequency: number, at: number, duration: number): void {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.05);
}

/** Due toni brevi, il secondo più acuto, più la vibrazione dove disponibile. */
export function playAlert(): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate([180, 90, 180]);
  }
  if (!context) {
    return;
  }
  try {
    if (context.state !== "running") {
      void context.resume().catch(() => undefined);
    }
    const at = context.currentTime + 0.03;
    tone(context, 880, at, 0.18);
    tone(context, 1320, at + 0.22, 0.26);
  } catch {
    // Resta l'avviso visivo.
  }
}
