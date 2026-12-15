/** Scelta fatta con il pulsante sopra le immagini; "auto" segue «Riduci movimento». */
export type PosePlayback = "auto" | "play" | "pause";

/** none: niente da animare; paused: pose affiancate; playing: pose che si alternano. */
export type PoseAnimation = "none" | "paused" | "playing";

/**
 * Con due pose (inizio e picco) l'alternarsi mostra il movimento; con una sola non
 * c'è niente da animare. Senza una scelta esplicita decide il sistema.
 */
export function poseAnimation(poses: number, playback: PosePlayback, reducedMotion: boolean): PoseAnimation {
  if (poses !== 2) {
    return "none";
  }
  const playing = playback === "play" || (playback === "auto" && !reducedMotion);
  return playing ? "playing" : "paused";
}
