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
  import { fade } from "svelte/transition";
  import { restFraction, restState, setTimerState } from "../../lib/domain/timers";
  import type { Session, SessionExercise } from "../../lib/domain/types";
  import {
    isExercisePending,
    isUpNext,
    nextPendingIndex,
    openSetIndex,
    type SetValues,
    upcomingSet,
  } from "../../lib/domain/workout";
  import Button from "../../lib/ui/Button.svelte";
  import { describeSet } from "../../lib/ui/describe";
  import { formatClock } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import { motion } from "../../lib/ui/motion.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import SetEditor from "./SetEditor.svelte";

  interface Props {
    session: Session;
    now: number;
    /** L'esercizio mostrato, se ce n'è uno. */
    exercise: SessionExercise | null;
    primary: PrimaryAction;
    onresume: () => void;
    onfinishtimer: () => void;
    oncanceltimer: () => void;
    onadjustrest: (deltaSeconds: number) => void;
    onskiprest: () => void;
    onchangeset: (entryId: string, setIndex: number, values: SetValues) => void;
    /** Apre il foglio di una serie: dal recupero, per cambiare quella dopo. */
    oneditset: (entryId: string, setIndex: number) => void;
    /** Serie a tempo o cardio registrata senza usare il timer. */
    oncompletewithouttimer: () => void;
  }

  let {
    session,
    now,
    exercise,
    primary,
    onresume,
    onfinishtimer,
    oncanceltimer,
    onadjustrest,
    onskiprest,
    onchangeset,
    oneditset,
    oncompletewithouttimer,
  }: Props = $props();

  const rest = $derived(restState(session, now));
  /** Ultimi secondi del recupero: il tempo cambia colore e ogni secondo "batte" (§6.6). */
  const endingSeconds = 5;
  const ending = $derived(rest.kind === "running" && rest.remainingSeconds <= endingSeconds);
  const timer = $derived(setTimerState(session, now));
  const timerExercise = $derived(
    timer.kind === "none" ? undefined : session.exercises.find((item) => item.id === timer.entryId),
  );

  /** La serie dopo il recupero; il nome dell'esercizio serve solo se sopra se ne sta guardando un altro. */
  const next = $derived.by(() => {
    const upcoming = upcomingSet(session);
    const entry = upcoming ? session.exercises[upcoming.exerciseIndex] : undefined;
    if (!upcoming || !entry) {
      return null;
    }
    return {
      entryId: entry.id,
      setIndex: upcoming.setIndex,
      name: upcoming.exerciseIndex === session.selectedExerciseIndex ? null : entry.exerciseName,
      text: describeSet(entry, upcoming.setIndex),
    };
  });

  /** L'esercizio mostrato non ha più serie da fare: si dice perché, e cosa viene dopo. */
  const closed = $derived.by(() => {
    const pending = nextPendingIndex(session);
    const following = pending === null ? undefined : session.exercises[pending];
    return {
      title: exercise?.skipped
        ? "Esercizio saltato"
        : following
          ? "Esercizio completato"
          : "Tutte le serie completate",
      subtitle: following ? `Prossimo: ${following.exerciseName}` : "Termina l'allenamento per salvarlo.",
    };
  });

  // Cosa VoiceOver annuncia: solo i passaggi importanti, mai il conto dei secondi.
  const announcement = $derived.by(() => {
    if (session.status === "paused") {
      return "";
    }
    if (timer.kind !== "none") {
      return timer.remainingSeconds === 0 ? "Obiettivo della serie raggiunto" : "";
    }
    if (isUpNext(session, now) && exercise) {
      return `Prossimo esercizio: ${exercise.exerciseName}`;
    }
    return rest.kind === "finished" ? "Recupero finito" : "";
  });

  // Tra uno stato e l'altro il contenuto cambia in dissolvenza: il vecchio esce svelto e il nuovo lo
  // segue, così le scritte non si accavallano. Solo opacità: i comandi non si spostano, e chi tocca
  // subito trova già attivo il pulsante nuovo.
  const vanish = (node: Element) => fade(node, { duration: motion(100) });
  const appear = (node: Element) => fade(node, { delay: motion(50), duration: motion(170) });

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
      <div class="phase" in:appear out:vanish>
        <div class="message">
          <p class="title"><Icon name="pause-fill" /> In pausa</p>
          <p class="hint">Tempo, recupero e timer della serie sono fermi.</p>
        </div>
        <Button size="lg" full icon="play-fill" onclick={onresume}>Riprendi</Button>
      </div>
    {:else if timer.kind !== "none"}
      {@const over = timer.remainingSeconds === 0}
      <div class="phase" in:appear out:vanish>
        <div class="caption">
          <p class="label">Serie {timer.setIndex + 1}{timerExercise ? ` · ${timerExercise.exerciseName}` : ""}</p>
        </div>
        <p class="clock num" class:over aria-live="off">
          {over ? `+${formatClock(timer.overtimeSeconds)}` : formatClock(timer.remainingSeconds)}
        </p>
        <div class="progress">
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
      </div>
    {:else if rest.kind === "running"}
      <div class="phase" in:appear out:vanish>
        <div class="caption">
          <p class="label">Recupero</p>
          {#if next}
            {@const target = next}
            <button
              type="button"
              class="next"
              aria-label="Poi {target.name ? `${target.name}, ` : ''}serie {target.setIndex + 1}: {target.text}. Modifica"
              onclick={() => oneditset(target.entryId, target.setIndex)}
            >
              <span class="next-text">Poi {#if target.name}{target.name} · {/if}<strong>{target.text}</strong></span>
              <Icon name="pencil-simple" size={16} />
            </button>
          {/if}
        </div>
        <p class="clock num" class:ending>
          <!-- Negli ultimi secondi il numero si ricrea a ogni secondo, così l'animazione parte con lui. -->
          {#key ending ? rest.remainingSeconds : 0}<span class="digits">{formatClock(rest.remainingSeconds)}</span>{/key}
        </p>
        <ProgressBar
          value={restFraction(rest)}
          label="Recupero rimanente"
          valueText="Mancano {rest.remainingSeconds} secondi su {rest.durationSeconds}"
        />
        <div class="buttons three">
          <Button variant="secondary" size="lg" aria-label="Togli 15 secondi" onclick={() => onadjustrest(-15)}>−15 s</Button>
          <Button variant="secondary" size="lg" icon="skip-forward" onclick={onskiprest}>Salta</Button>
          <Button variant="secondary" size="lg" aria-label="Aggiungi 15 secondi" onclick={() => onadjustrest(15)}>+15 s</Button>
        </div>
      </div>
    {:else}
      <div class="phase" in:appear out:vanish>
        {#if exercise && isExercisePending(exercise)}
          {@const entry = exercise}
          {@const setIndex = openSetIndex(entry)}
          <SetEditor
            exercise={entry}
            {setIndex}
            layout="panel"
            onchange={(values) => onchangeset(entry.id, setIndex, values)}
          />
          {#if entry.measure !== "reps"}
            <Button variant="plain" full onclick={oncompletewithouttimer}>Registra senza timer</Button>
          {/if}
        {:else if exercise}
          <div class="message">
            <p class="title">{closed.title}</p>
            <p class="hint">{closed.subtitle}</p>
          </div>
        {/if}
        <!-- A recupero finito l'azione principale si fa notare: è il momento di ripartire. -->
        <div class="primary" class:ready={rest.kind === "finished"}>
          <Button size="lg" full icon={primary.icon} onclick={primary.run}>{primary.label}</Button>
        </div>
        {#if rest.kind === "finished"}
          <p class="finished"><Icon name="check-circle-fill" /> Recupero finito</p>
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
  /* Sempre alto uguale: tra serie, recupero e timer cambia solo il contenuto, mai la posizione. */
  .panel {
    --panel-content: 228px;

    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 40;
    /* In basso, la stessa distanza dalla barra Home della barra delle sezioni. */
    padding: var(--space-4) var(--page-padding) max(var(--space-4), calc(env(safe-area-inset-bottom) - var(--space-2)));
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
    max-width: calc(var(--content-max) - 2 * var(--page-padding));
    margin: 0 auto;
  }

  /* Tutti gli stati nella stessa cella: durante il cambio il vecchio e il nuovo si sovrappongono. */
  .phase {
    display: grid;
    grid-area: 1 / 1;
    grid-template-columns: minmax(0, 1fr);
    align-content: space-between;
    gap: var(--space-3);
    min-height: var(--panel-content);
  }

  .message {
    display: grid;
    gap: var(--space-1);
    align-self: center;
    text-align: center;
  }

  /* Il messaggio sta al centro dello spazio sopra il pulsante. */
  .phase:has(> .message) {
    grid-template-rows: 1fr auto;
    align-content: stretch;
  }

  .title {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .hint {
    color: var(--text-2);
    font-size: 15px;
    line-height: 1.35;
    text-align: center;
    text-wrap: balance;
  }

  .caption {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 24px;
  }

  .label {
    overflow: hidden;
    color: var(--text-2);
    font-size: 15px;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .next {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    color: var(--text-2);
    font-size: 15px;
  }

  /* Riga bassa, ma con un'area di tocco di 44 px. */
  .next::after {
    position: absolute;
    inset: -12px -8px;
    content: "";
  }

  .next-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .next strong {
    color: var(--text);
    font-weight: 700;
  }

  .progress {
    display: grid;
    gap: var(--space-2);
  }

  /* Si legge anche col telefono appoggiato a terra. */
  .clock {
    font-size: 76px;
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 0.9;
    text-align: center;
    animation: settle var(--duration-spring) var(--ease-spring);
  }

  @keyframes settle {
    from {
      transform: scale(0.84);
    }
  }

  .clock.over {
    color: var(--success);
  }

  .clock.ending {
    color: var(--accent-text);
  }

  .digits {
    display: inline-block;
  }

  /* Con "Riduci movimento" le animazioni si spengono (theme.css): resta il colore. */
  .ending .digits {
    animation: beat 600ms var(--ease-out);
  }

  @keyframes beat {
    from {
      transform: scale(1.1);
    }

    to {
      transform: scale(1);
    }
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

  /* A cavallo del bordo: si vede senza spostare i comandi. */
  .finished {
    position: absolute;
    top: 0;
    left: 50%;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 var(--space-4) 0 var(--space-3);
    border-radius: var(--radius-full);
    background: var(--accent);
    color: var(--on-accent);
    font-size: 15px;
    font-weight: 750;
    white-space: nowrap;
    translate: -50% -50%;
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
