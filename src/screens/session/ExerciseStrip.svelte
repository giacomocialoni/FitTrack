<script lang="ts">
  import { backOut } from "svelte/easing";
  import { scale } from "svelte/transition";
  import { getExercise } from "../../lib/domain/catalog";
  import { isSetCompleted } from "../../lib/domain/sessions";
  import type { Session } from "../../lib/domain/types";
  import { isExerciseDone } from "../../lib/domain/workout";
  import Icon from "../../lib/ui/Icon.svelte";
  import { motion, reducedMotion } from "../../lib/ui/motion.svelte";
  import ExerciseImages from "../exercises/ExerciseImages.svelte";

  interface Props {
    session: Session;
    onselect: (index: number) => void;
    onadd: () => void;
  }

  let { session, onselect, onadd }: Props = $props();

  // Derivato: la striscia si muove solo quando cambia esercizio, non a ogni serie.
  const selected = $derived(session.selectedExerciseIndex);
  let strip = $state<HTMLElement>();
  let settled = false;

  // Con tanti esercizi la striscia scorre di lato: quello mostrato resta sempre in vista, al centro.
  $effect(() => {
    const item = strip?.children[selected];
    if (!strip || !(item instanceof HTMLElement)) {
      return;
    }
    const left = item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2;
    strip.scrollTo({ left, behavior: settled && !reducedMotion.current ? "smooth" : "auto" });
    settled = true;
  });
</script>

<nav aria-label="Esercizi">
  <ol class="strip" bind:this={strip}>
    {#each session.exercises as exercise, index (exercise.id)}
      {@const catalog = getExercise(exercise.exerciseId)}
      {@const current = index === selected}
      {@const finished = isExerciseDone(exercise)}
      {@const completed = exercise.sets.filter(isSetCompleted).length}
      {@const status = exercise.skipped ? "saltato" : finished ? "completato" : `${completed} di ${exercise.sets.length} serie`}
      <li>
        <button
          type="button"
          class="item"
          class:current
          class:finished
          class:skipped={exercise.skipped}
          aria-current={current ? "step" : undefined}
          aria-label="{exercise.exerciseName}, {status}"
          onclick={() => onselect(index)}
        >
          <span class="picture">
            {#if catalog}<ExerciseImages exercise={catalog} variant="thumb" />{:else}<span class="number">{index + 1}</span>{/if}
            {#if finished || exercise.skipped}
              <span class="mark" in:scale={{ start: 0.3, duration: motion(320), easing: backOut }}>
                <Icon name={finished ? "check" : "skip-forward"} size={12} />
              </span>
            {/if}
          </span>
          <span class="bar"><span style:width="{(completed / exercise.sets.length) * 100}%"></span></span>
        </button>
      </li>
    {/each}
    <li>
      <button type="button" class="add" aria-label="Aggiungi esercizi" onclick={onadd}><Icon name="plus" /></button>
    </li>
  </ol>
</nav>

<style>
  /* Fino ai bordi dello schermo; il margine interno lascia posto al contorno della miniatura scelta. */
  .strip {
    position: relative;
    display: flex;
    gap: var(--space-2);
    margin: 0 calc(-1 * var(--page-padding));
    padding: 4px var(--page-padding);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  .strip::-webkit-scrollbar {
    display: none;
  }

  li {
    flex: none;
  }

  .item {
    display: grid;
    gap: 7px;
    border-radius: var(--radius-sm);
  }

  .picture {
    position: relative;
    display: block;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-sm);
    outline: 2px solid transparent;
    outline-offset: 2px;
    transition:
      outline-color var(--duration-base) var(--ease-out),
      transform var(--duration-fast) var(--ease-out);
  }

  .item:active .picture {
    transform: scale(0.94);
  }

  /* Quelli non mostrati arretrano un po': l'occhio va subito a quello in corso. */
  .picture > :global(.images) {
    opacity: 0.55;
    transition: opacity var(--duration-base) var(--ease-out);
  }

  .current .picture > :global(.images) {
    opacity: 1;
  }

  .current .picture {
    outline-color: var(--accent);
  }

  .number {
    display: grid;
    place-items: center;
    height: 100%;
    border-radius: inherit;
    background: var(--fill);
    font-size: 17px;
    font-weight: 700;
  }

  .mark {
    position: absolute;
    right: -5px;
    bottom: -5px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 2px solid var(--bg);
    border-radius: var(--radius-full);
    background: var(--fill-strong);
    color: var(--text);
  }

  .finished .mark {
    background: var(--success);
    color: var(--bg);
  }

  .bar {
    height: 4px;
    overflow: hidden;
    border-radius: var(--radius-full);
    background: var(--fill-strong);
  }

  .bar span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
    transition: width var(--duration-slow) var(--ease-out);
  }

  .finished .bar span {
    background: var(--success);
  }

  .add {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-sm);
    background: var(--card);
    color: var(--text-2);
    font-size: 20px;
  }

  .add:active {
    background: var(--fill);
  }
</style>
