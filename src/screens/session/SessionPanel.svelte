<script lang="ts" module>
  import type { IconName } from "../../lib/ui/icons";

  /** L'azione principale del momento: completare, avviare il timer, andare avanti, terminare. */
  export interface PrimaryAction {
    label: string;
    icon: IconName;
    run: () => void;
  }
</script>

<script lang="ts">
  import { restFraction, restState, setTimerState } from "../../lib/domain/timers";
  import type { Session } from "../../lib/domain/types";
  import { upcomingSet } from "../../lib/domain/workout";
  import Button from "../../lib/ui/Button.svelte";
  import { describeSet } from "../../lib/ui/describe";
  import { formatClock } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";

  interface Props {
    session: Session;
    now: number;
    primary: PrimaryAction | null;
    onresume: () => void;
    onfinishtimer: () => void;
    oncanceltimer: () => void;
    onadjustrest: (deltaSeconds: number) => void;
    onskiprest: () => void;
  }

  let { session, now, primary, onresume, onfinishtimer, oncanceltimer, onadjustrest, onskiprest }: Props = $props();

  const rest = $derived(restState(session, now));
  /** Ultimi secondi del recupero: il tempo cambia colore e ogni secondo "batte" (§6.6). */
  const endingSeconds = 5;
  const ending = $derived(rest.kind === "running" && rest.remainingSeconds <= endingSeconds);
  const timer = $derived(setTimerState(session, now));
  const timerExercise = $derived(
    timer.kind === "none" ? undefined : session.exercises.find((item) => item.id === timer.entryId),
  );

  const nextText = $derived.by(() => {
    const next = upcomingSet(session);
    const exercise = next ? session.exercises[next.exerciseIndex] : undefined;
    if (!next || !exercise) {
      return null;
    }
    return `${exercise.exerciseName} · serie ${next.setIndex + 1} di ${exercise.sets.length} · ${describeSet(exercise, next.setIndex)}`;
  });

  // Cosa VoiceOver annuncia: solo i passaggi importanti, mai il conto dei secondi.
  const announcement = $derived.by(() => {
    if (session.status === "paused") {
      return "";
    }
    if (timer.kind !== "none") {
      return timer.remainingSeconds === 0 ? "Obiettivo della serie raggiunto" : "";
    }
    return rest.kind === "finished" ? "Recupero finito" : "";
  });

  // Altezza del pannello: la pagina lascia quello spazio in fondo, e i messaggi compaiono sopra.
  let height = $state(0);
  $effect(() => {
    document.documentElement.style.setProperty("--session-panel", `${height}px`);
  });
  $effect(() => () => document.documentElement.style.removeProperty("--session-panel"));
</script>

<div class="panel" bind:offsetHeight={height}>
  <!-- Sempre presente: VoiceOver legge i cambi di testo, mentre un elemento appena aggiunto può sfuggirgli. -->
  <p class="visually-hidden" role="status">{announcement}</p>
  <div class="inner">
    {#if session.status === "paused"}
      <div class="state">
        <span class="badge"><Icon name="pause-fill" /></span>
        <div>
          <p class="title">In pausa</p>
          <p class="subtitle">Tempo, recupero e timer della serie sono fermi.</p>
        </div>
      </div>
      <Button size="lg" full icon="play-fill" onclick={onresume}>Riprendi</Button>
    {:else if timer.kind !== "none"}
      {@const over = timer.remainingSeconds === 0}
      <div class="timer">
        <div class="timer-top">
          <p class="label">
            Serie {timer.setIndex + 1}{timerExercise ? ` · ${timerExercise.exerciseName}` : ""}
          </p>
          <p class="clock num" class:over aria-live="off">
            {over ? `+${formatClock(timer.overtimeSeconds)}` : formatClock(timer.remainingSeconds)}
          </p>
        </div>
        <ProgressBar
          value={timer.elapsedMs / 1000 / timer.targetSeconds}
          label="Durata della serie"
          valueText={over ? "Obiettivo raggiunto" : `Mancano ${timer.remainingSeconds} secondi`}
          tone={over ? "success" : "accent"}
        />
        <p class="hint">
          {over ? "Obiettivo raggiunto: puoi continuare o fermarti." : `Obiettivo ${formatClock(timer.targetSeconds)}`}
        </p>
      </div>
      <div class="buttons two">
        <Button variant="secondary" size="lg" onclick={oncanceltimer}>Annulla</Button>
        <Button size="lg" icon="check" onclick={onfinishtimer}>Fine serie</Button>
      </div>
    {:else if rest.kind === "running"}
      <div class="rest">
        <div class="timer-top">
          <p class="label">Recupero</p>
          <p class="clock num" class:ending>
            <!-- Negli ultimi secondi il numero si ricrea a ogni secondo, così l'animazione parte con lui. -->
            {#key ending ? rest.remainingSeconds : 0}<span class="digits">{formatClock(rest.remainingSeconds)}</span>{/key}
          </p>
        </div>
        <ProgressBar
          value={restFraction(rest)}
          label="Recupero rimanente"
          valueText="Mancano {rest.remainingSeconds} secondi su {rest.durationSeconds}"
        />
        {#if nextText}<p class="hint">Prossima: {nextText}</p>{/if}
      </div>
      <div class="buttons three">
        <Button variant="secondary" size="lg" aria-label="Togli 15 secondi" onclick={() => onadjustrest(-15)}>−15 s</Button>
        <Button variant="secondary" size="lg" icon="skip-forward" onclick={onskiprest}>Salta</Button>
        <Button variant="secondary" size="lg" aria-label="Aggiungi 15 secondi" onclick={() => onadjustrest(15)}>+15 s</Button>
      </div>
    {:else}
      {#if rest.kind === "finished"}
        <p class="finished"><Icon name="check-circle-fill" /> Recupero finito</p>
      {/if}
      {#if primary}
        <!-- A recupero finito l'azione principale si fa notare: è il momento di ripartire. -->
        <div class="primary" class:ready={rest.kind === "finished"}>
          <Button size="lg" full icon={primary.icon} onclick={primary.run}>{primary.label}</Button>
        </div>
      {/if}
    {/if}
  </div>
</div>

<style>
  .panel {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 40;
    padding: var(--space-3) var(--page-padding) max(var(--space-3), env(safe-area-inset-bottom));
    border-top: 1px solid var(--separator);
    background: color-mix(in srgb, var(--bar) 92%, transparent);
    backdrop-filter: blur(20px) saturate(1.6);
    -webkit-backdrop-filter: blur(20px) saturate(1.6);
  }

  /* Ancorato all'altezza intera dello schermo: vedi TabBar.svelte. */
  @media (display-mode: standalone) {
    .panel {
      top: 100lvh;
      bottom: auto;
      translate: 0 -100%;
    }
  }

  .inner {
    display: grid;
    gap: var(--space-3);
    max-width: calc(var(--content-max) - 2 * var(--page-padding));
    margin: 0 auto;
  }

  .state {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .badge {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--radius-md);
    background: var(--fill-strong);
    font-size: 20px;
  }

  .title {
    font-size: 17px;
    font-weight: 700;
  }

  .subtitle,
  .hint {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.35;
  }

  .timer,
  .rest {
    display: grid;
    gap: var(--space-2);
  }

  .timer-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .label {
    overflow: hidden;
    color: var(--text-2);
    font-size: 15px;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .clock {
    flex: none;
    font-size: 40px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1;
  }

  .clock.over {
    color: var(--success);
  }

  .clock.ending {
    color: var(--accent-text);
  }

  .digits {
    display: inline-block;
    transform-origin: right center;
  }

  /* Con "Riduci movimento" le animazioni si spengono (theme.css): resta il colore. */
  .ending .digits {
    animation: beat 600ms var(--ease-out);
  }

  @keyframes beat {
    from {
      transform: scale(1.14);
    }

    to {
      transform: scale(1);
    }
  }

  .hint {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .buttons {
    display: grid;
    gap: var(--space-2);
  }

  .two {
    grid-template-columns: 1fr 1.4fr;
  }

  .three {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .finished {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    color: var(--accent-text);
    font-size: 17px;
    font-weight: 750;
    animation: arrive var(--duration-slow) var(--ease-out) both;
  }

  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.96);
    }
  }

  .primary {
    border-radius: var(--radius-lg);
  }

  /* Tre onde attorno al pulsante, poi si ferma: si nota senza distrarre. */
  .primary.ready {
    animation: ready 1.1s ease-out 3;
  }

  @keyframes ready {
    from {
      box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 60%, transparent);
    }

    to {
      box-shadow: 0 0 0 14px color-mix(in srgb, var(--accent) 0%, transparent);
    }
  }
</style>
