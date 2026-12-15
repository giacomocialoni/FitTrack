<script lang="ts">
  import {
    countCompletedSets,
    countPlannedSets,
    isSetCompleted,
    sessionPercent,
    sessionVolume,
  } from "../../lib/domain/sessions";
  import { limits, type SessionExercise } from "../../lib/domain/types";
  import { historyActions } from "../../lib/state/history-actions";
  import { router } from "../../lib/state/router.svelte";
  import { tabLabels } from "../../lib/state/routes";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { confirm } from "../../lib/ui/confirm.svelte";
  import { describeProgress, describeSet, sessionStatusLabels } from "../../lib/ui/describe";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import {
    capitalize,
    formatKg,
    formatLongDate,
    formatShortDate,
    formatTime,
    formatWorkoutDuration,
  } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import Ring from "../../lib/ui/Ring.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import StatTiles from "../../lib/ui/StatTiles.svelte";
  import NoteSheet from "../session/NoteSheet.svelte";

  interface Props {
    sessionId: string;
  }

  let { sessionId }: Props = $props();

  const session = $derived(historyActions.find(sessionId));
  const back = $derived({ label: tabLabels[router.tab], onclick: () => router.back() });
  /** Eliminata da qui: non si mostra «non trovato» mentre si torna indietro. */
  let removed = $state(false);

  interface NoteTarget {
    entryId: string | null;
    title: string;
    value: string;
    maxlength: number;
  }

  let noteOpen = $state(false);
  let noteTarget = $state<NoteTarget | null>(null);

  function editNote(target: NoteTarget): void {
    noteTarget = target;
    noteOpen = true;
  }

  function timeRange(startedAt: string, endedAt: string | null): string {
    const start = formatTime(new Date(startedAt));
    return endedAt ? `Dalle ${start} alle ${formatTime(new Date(endedAt))}` : `Alle ${start}`;
  }

  /** Le serie una per una solo se almeno una è fatta; altrimenti basta una riga. */
  function showsSets(exercise: SessionExercise): boolean {
    return exercise.sets.some(isSetCompleted);
  }

  async function remove(): Promise<void> {
    if (!session) {
      return;
    }
    const confirmed = await confirm({
      title: "Eliminare l'allenamento?",
      message: `${session.planName} del ${formatShortDate(new Date(session.startedAt))} sparisce dallo storico e dalle statistiche.`,
      confirmLabel: "Elimina l'allenamento",
      destructive: true,
    });
    if (confirmed) {
      removed = true;
      router.back();
      void historyActions.remove(sessionId);
    }
  }
</script>

{#if removed}
  <!-- Si torna indietro. -->
{:else if !session}
  <ScreenHeader title="Allenamento" {back} />
  <div class="page">
    <EmptyState icon="clock-counter-clockwise" title="Allenamento non trovato">
      Forse è stato eliminato. Gli allenamenti conclusi sono nello storico, in Stats.
    </EmptyState>
  </div>
{:else}
  {@const percent = sessionPercent(session)}
  {@const completed = session.status === "completed"}
  <ScreenHeader title={session.planName} eyebrow={capitalize(formatLongDate(new Date(session.startedAt)))} {back} />

  <div class="page">
    <section class="hero">
      <Ring value={percent / 100} label="Completato al {percent}%" size={92} tone={completed ? "success" : "accent"}>
        <span class="percent num">{percent}%</span>
      </Ring>
      <div class="hero-text">
        <p class="status">{sessionStatusLabels[session.status]}</p>
        <p class="time">{timeRange(session.startedAt, session.endedAt)}</p>
      </div>
    </section>

    <Card>
      <StatTiles
        tiles={[
          { label: "Durata", value: formatWorkoutDuration(session.elapsedSeconds) },
          { label: "Serie", value: `${countCompletedSets(session)} di ${countPlannedSets(session)}` },
          { label: "Volume", value: formatKg(Math.round(sessionVolume(session))) },
        ]}
      />
    </Card>

    <Card title="Nota dell'allenamento">
      {#if session.note}<p class="note-text">{session.note}</p>{/if}
      <div class="note-action">
        <Button
          variant="plain"
          icon={session.note ? "pencil-simple" : "note-pencil"}
          onclick={() =>
            editNote({ entryId: null, title: "Nota dell'allenamento", value: session.note, maxlength: limits.sessionNote })}
        >
          {session.note ? "Modifica la nota" : "Aggiungi una nota"}
        </Button>
      </div>
    </Card>

    <section class="group" aria-labelledby="exercises-title">
      <h2 id="exercises-title" class="section-title">Esercizi</h2>
      {#each session.exercises as exercise (exercise.id)}
        {@const progress = describeProgress(exercise)}
        <article class="exercise" class:skipped={exercise.skipped}>
          <header class="exercise-head">
            <h3 class="exercise-name">{exercise.exerciseName}</h3>
            <span class="badge" class:done={progress === "Completato"} class:skip={exercise.skipped}>{progress}</span>
          </header>
          {#if showsSets(exercise)}
            <ol class="sets">
              {#each exercise.sets as set, index (index)}
                {@const done = isSetCompleted(set)}
                <li class="set" class:missed={!done}>
                  <span class="set-number num" aria-hidden="true">{index + 1}</span>
                  <span class="set-text">
                    <span class="visually-hidden">Serie {index + 1}:</span>
                    {done ? describeSet(exercise, index) : "Non fatta"}
                  </span>
                  {#if done}<span class="set-check" aria-hidden="true"><Icon name="check" size={16} /></span>{/if}
                </li>
              {/each}
            </ol>
          {:else if !exercise.skipped}
            <p class="none">Nessuna serie fatta.</p>
          {/if}
          {#if exercise.note}<p class="note-text">{exercise.note}</p>{/if}
          <div class="note-action">
            <Button
              variant="plain"
              size="sm"
              icon={exercise.note ? "pencil-simple" : "note-pencil"}
              aria-label={exercise.note
                ? `Modifica la nota di ${exercise.exerciseName}`
                : `Aggiungi una nota a ${exercise.exerciseName}`}
              onclick={() =>
                editNote({
                  entryId: exercise.id,
                  title: `Nota: ${exercise.exerciseName}`,
                  value: exercise.note,
                  maxlength: limits.exerciseNote,
                })}
            >
              {exercise.note ? "Modifica la nota" : "Aggiungi una nota"}
            </Button>
          </div>
        </article>
      {:else}
        <p class="empty">Nessun esercizio in questo allenamento.</p>
      {/each}
    </section>

    <div class="danger">
      <Button variant="secondary" full icon="trash" onclick={remove}>Elimina l'allenamento</Button>
    </div>
  </div>
{/if}

<NoteSheet
  bind:open={noteOpen}
  title={noteTarget?.title ?? "Nota"}
  value={noteTarget?.value ?? ""}
  maxlength={noteTarget?.maxlength ?? limits.exerciseNote}
  onsave={(text) => {
    const target = noteTarget;
    if (!target) {
      return;
    }
    if (target.entryId) {
      void historyActions.setExerciseNote(sessionId, target.entryId, text);
    } else {
      void historyActions.setSessionNote(sessionId, text);
    }
  }}
/>

<style>
  .hero {
    display: flex;
    align-items: center;
    gap: var(--space-5);
    padding: var(--space-2) var(--space-2) 0;
  }

  .percent {
    font-size: 21px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .hero-text {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .status {
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.01em;
  }

  .time {
    color: var(--text-2);
    font-size: 15px;
  }

  .note-text {
    font-size: 15px;
    line-height: 1.45;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  .note-action {
    display: flex;
    margin: calc(-1 * var(--space-2)) 0 calc(-1 * var(--space-2)) calc(-1 * var(--space-2));
  }

  .group {
    display: grid;
    gap: var(--space-3);
  }

  .section-title {
    padding: 0 var(--space-4);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .exercise {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-4) var(--space-3);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .exercise-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .exercise-name {
    font-size: 17px;
    font-weight: 700;
  }

  .skipped .exercise-name {
    color: var(--text-2);
  }

  .badge {
    flex: none;
    padding: 2px var(--space-2);
    border-radius: var(--radius-full);
    background: var(--fill);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 700;
  }

  .badge.done {
    color: var(--success);
  }

  .badge.skip {
    color: var(--warning);
  }

  .sets {
    display: grid;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .set {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 32px;
    font-size: 15px;
  }

  .set-number {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: var(--radius-full);
    background: var(--fill);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 700;
  }

  .set-text {
    flex: 1;
  }

  .missed .set-text {
    color: var(--text-3);
  }

  .none {
    color: var(--text-3);
    font-size: 15px;
  }

  .set-check {
    display: inline-flex;
    color: var(--success);
  }

  .empty {
    padding: 0 var(--space-4);
    color: var(--text-2);
  }

  .danger :global(button) {
    color: var(--danger);
  }
</style>
