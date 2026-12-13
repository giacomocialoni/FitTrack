<script lang="ts">
  import { isSetCompleted } from "../../lib/domain/sessions";
  import type { Session } from "../../lib/domain/types";
  import { isExerciseDone, nextPendingIndex } from "../../lib/domain/workout";
  import Button from "../../lib/ui/Button.svelte";
  import { describeProgress } from "../../lib/ui/describe";
  import Icon from "../../lib/ui/Icon.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";

  interface Props {
    open: boolean;
    session: Session;
    onselect: (index: number) => void;
    onadd: () => void;
  }

  let { open = $bindable(false), session, onselect, onadd }: Props = $props();

  const next = $derived(nextPendingIndex(session));
  const done = $derived(session.exercises.filter(isExerciseDone).length);

  function select(index: number): void {
    open = false;
    onselect(index);
  }
</script>

<Sheet bind:open title="Esercizi" description="{done} di {session.exercises.length} completati">
  <ol class="list">
    {#each session.exercises as exercise, index (exercise.id)}
      {@const current = index === session.selectedExerciseIndex}
      {@const finished = isExerciseDone(exercise)}
      {@const completedSets = exercise.sets.filter(isSetCompleted).length}
      <li>
        <button
          type="button"
          class="row"
          class:current
          aria-current={current ? "step" : undefined}
          onclick={() => select(index)}
        >
          <span class="badge" class:finished class:skipped={exercise.skipped}>
            {#if finished}
              <Icon name="check" />
            {:else if exercise.skipped}
              <Icon name="skip-forward" />
            {:else}
              {index + 1}
            {/if}
          </span>
          <span class="text">
            <span class="name">{exercise.exerciseName}</span>
            <span class="meta">{exercise.group} · {describeProgress(exercise)}</span>
          </span>
          {#if !exercise.skipped && !finished && completedSets > 0}
            <span class="meter" aria-hidden="true">
              <span style:width="{(completedSets / exercise.sets.length) * 100}%"></span>
            </span>
          {/if}
          {#if current}<span class="now">Ora</span>{/if}
        </button>
      </li>
    {/each}
  </ol>
  {#snippet actions()}
    {#if next !== null && next !== session.selectedExerciseIndex}
      <Button size="lg" full icon="arrow-right" onclick={() => select(next)}>Vai al prossimo da fare</Button>
    {/if}
    <Button
      variant="secondary"
      size="lg"
      full
      icon="list-plus"
      onclick={() => {
        open = false;
        onadd();
      }}
    >
      Aggiungi esercizi
    </Button>
  {/snippet}
</Sheet>

<style>
  .list {
    display: grid;
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 60px;
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--separator);
    color: var(--text);
    text-align: left;
  }

  .badge {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: var(--radius-full);
    background: var(--fill);
    font-size: 15px;
    font-weight: 700;
  }

  .current .badge {
    background: var(--accent);
    color: var(--on-accent);
  }

  .badge.finished {
    background: var(--success);
    color: var(--bg);
  }

  .badge.skipped {
    color: var(--text-2);
  }

  .text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .name {
    overflow: hidden;
    font-size: 16px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta {
    color: var(--text-2);
    font-size: 14px;
  }

  .meter {
    flex: none;
    width: 40px;
    height: 4px;
    overflow: hidden;
    border-radius: var(--radius-full);
    background: var(--ring-track);
  }

  .meter span {
    display: block;
    height: 100%;
    background: var(--accent);
  }

  .now {
    flex: none;
    color: var(--accent-text);
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
  }
</style>
