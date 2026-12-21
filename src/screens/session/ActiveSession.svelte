<script lang="ts">
  import { countCompletedSets, countPlannedSets, isSetCompleted } from "../../lib/domain/sessions";
  import { elapsedSeconds, setTimerState } from "../../lib/domain/timers";
  import { limits, type Session, type SessionExercise } from "../../lib/domain/types";
  import {
    finishCheck,
    isExercisePending,
    nextPendingIndex,
    openSetIndex,
    type SetValues,
  } from "../../lib/domain/workout";
  import { clock } from "../../lib/state/clock.svelte";
  import { router } from "../../lib/state/router.svelte";
  import { sessionToastScope, workout } from "../../lib/state/workout.svelte";
  import ActionSheet, { type ActionItem } from "../../lib/ui/ActionSheet.svelte";
  import { confirm } from "../../lib/ui/confirm.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { formatClock } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import { reducedMotion } from "../../lib/ui/motion.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import { showToast, toaster } from "../../lib/ui/toast.svelte";
  import ExerciseDetailSheet from "../exercises/ExerciseDetailSheet.svelte";
  import ExercisePickerSheet from "../exercises/ExercisePickerSheet.svelte";
  import ExerciseListSheet from "./ExerciseListSheet.svelte";
  import ExerciseView from "./ExerciseView.svelte";
  import NoteSheet from "./NoteSheet.svelte";
  import SessionPanel, { type PrimaryAction } from "./SessionPanel.svelte";
  import SetEditSheet from "./SetEditSheet.svelte";

  interface Props {
    session: Session;
  }

  let { session }: Props = $props();

  const now = $derived(clock.now);
  const index = $derived(session.selectedExerciseIndex);
  const exercise = $derived<SessionExercise | null>(session.exercises[index] ?? null);
  const count = $derived(session.exercises.length);
  const paused = $derived(session.status === "paused");
  const done = $derived(countCompletedSets(session));
  const planned = $derived(countPlannedSets(session));
  const presentIds = $derived(new Set(session.exercises.map((item) => item.exerciseId)));

  // --- Fogli ---------------------------------------------------------------------

  let sessionMenuOpen = $state(false);
  let exerciseMenuOpen = $state(false);
  let listOpen = $state(false);
  let addOpen = $state(false);
  let replaceOpen = $state(false);
  let replaceEntryId = $state<string | null>(null);
  let detailOpen = $state(false);
  let noteOpen = $state(false);
  let noteTarget = $state.raw<{ entryId: string | null; title: string; value: string; maxlength: number } | null>(null);
  let setOpen = $state(false);
  let setTarget = $state.raw<{ entryId: string; setIndex: number; intro?: string } | null>(null);

  const setExercise = $derived(
    setTarget ? (session.exercises.find((item) => item.id === setTarget?.entryId) ?? null) : null,
  );

  function openSet(entryId: string, setIndex: number, intro?: string): void {
    setTarget = { entryId, setIndex, intro };
    setOpen = true;
  }

  function openSessionNote(): void {
    noteTarget = { entryId: null, title: "Nota dell'allenamento", value: session.note, maxlength: limits.sessionNote };
    noteOpen = true;
  }

  function openExerciseNote(entry: SessionExercise): void {
    noteTarget = { entryId: entry.id, title: `Nota: ${entry.exerciseName}`, value: entry.note, maxlength: limits.exerciseNote };
    noteOpen = true;
  }

  // I messaggi dell'allenamento (con il loro «Annulla») restano qui: non seguono altrove.
  $effect(() => () => toaster.dismissScope(sessionToastScope));

  // Cambiando esercizio si torna in cima, dove ci sono immagini e obiettivi.
  let shownIndex: number | null = null;
  $effect(() => {
    if (shownIndex !== null && shownIndex !== index) {
      window.scrollTo({ top: 0, behavior: reducedMotion.current ? "auto" : "smooth" });
    }
    shownIndex = index;
  });

  // --- Azioni ----------------------------------------------------------------------

  /** Dopo una serie cardio si propone di aggiungere la distanza (§6.6). */
  async function complete(entry: SessionExercise): Promise<void> {
    const result = await workout.completeSet(entry.id);
    if (result && entry.measure === "cardio") {
      openSet(result.entryId, result.setIndex, "Serie completata: aggiungi la distanza, se vuoi.");
    }
  }

  async function finishTimer(): Promise<void> {
    const timer = session.setTimer;
    const entry = timer ? session.exercises.find((item) => item.id === timer.entryId) : undefined;
    if (entry) {
      await complete(entry);
    }
  }

  async function cancelTimer(): Promise<void> {
    const timer = setTimerState(session, Date.now());
    if (timer.kind !== "none" && timer.elapsedMs >= 10_000) {
      const confirmed = await confirm({
        title: "Annullare il timer?",
        message: "Il tempo misurato finora non verrà registrato: la serie resta da fare.",
        confirmLabel: "Annulla il timer",
        cancelLabel: "Continua la serie",
        destructive: true,
      });
      if (!confirmed) {
        return;
      }
    }
    await workout.cancelSetTimer();
  }

  async function finish(): Promise<void> {
    const check = finishCheck(session);
    if (check.kind === "empty") {
      const discard = await confirm({
        title: "Nessuna serie completata",
        message: "Un allenamento senza serie completate non si salva. Vuoi scartarlo?",
        confirmLabel: "Scarta l'allenamento",
        cancelLabel: "Continua ad allenarti",
        destructive: true,
      });
      if (discard) {
        await discardNow();
      }
      return;
    }
    if (check.kind === "partial") {
      const missing = check.missingSets === 1 ? "Manca 1 serie" : `Mancano ${check.missingSets} serie`;
      const confirmed = await confirm({
        title: "Terminare l'allenamento?",
        message: `${missing}: verrà salvato come parziale.`,
        confirmLabel: "Termina e salva",
        cancelLabel: "Continua ad allenarti",
      });
      if (!confirmed) {
        return;
      }
    }
    await workout.finish();
  }

  async function discard(): Promise<void> {
    const confirmed = await confirm({
      title: "Scartare l'allenamento?",
      message: "Non verrà salvato nulla: serie, note e tempo andranno persi.",
      confirmLabel: "Scarta",
      destructive: true,
    });
    if (confirmed) {
      await discardNow();
    }
  }

  async function discardNow(): Promise<void> {
    if (await workout.discard()) {
      showToast("Allenamento scartato.");
      router.back();
    }
  }

  async function removeExercise(entry: SessionExercise): Promise<void> {
    if (entry.sets.some(isSetCompleted)) {
      const confirmed = await confirm({
        title: `Togliere ${entry.exerciseName}?`,
        message: "Le sue serie completate non verranno salvate.",
        confirmLabel: "Togli l'esercizio",
        destructive: true,
      });
      if (!confirmed) {
        return;
      }
    }
    await workout.removeExercise(entry.id);
  }

  function changeSet(entryId: string, setIndex: number, values: SetValues): void {
    void workout.updateSet(entryId, setIndex, values);
  }

  // --- Azione principale e menu ------------------------------------------------------

  const primary = $derived.by((): PrimaryAction | null => {
    if (count === 0) {
      return { label: "Aggiungi esercizi", icon: "list-plus", run: () => (addOpen = true) };
    }
    const entry = exercise;
    if (entry && isExercisePending(entry)) {
      const setIndex = openSetIndex(entry);
      if (entry.measure === "reps") {
        return { label: `Completa la serie ${setIndex + 1}`, icon: "check", run: () => void complete(entry) };
      }
      const seconds = entry.sets[setIndex]?.durationSeconds ?? entry.durationTargetSeconds;
      return {
        label: `Avvia la serie ${setIndex + 1} · ${formatClock(seconds)}`,
        icon: "play-fill",
        run: () => void workout.startSetTimer(entry.id),
      };
    }
    if (nextPendingIndex(session) !== null) {
      return { label: "Prossimo esercizio", icon: "arrow-right", run: () => void workout.goToNextPending() };
    }
    return { label: "Termina l'allenamento", icon: "flag-checkered", run: () => void finish() };
  });

  const sessionActions = $derived<ActionItem[]>([
    { label: "Elenco degli esercizi", icon: "list-numbers", disabled: count === 0, run: () => (listOpen = true) },
    { label: "Aggiungi esercizi", icon: "list-plus", run: () => (addOpen = true) },
    {
      label: session.note ? "Modifica la nota dell'allenamento" : "Nota dell'allenamento",
      icon: "note-pencil",
      run: openSessionNote,
    },
    { label: "Termina l'allenamento", icon: "flag-checkered", run: () => void finish() },
    { label: "Scarta l'allenamento", icon: "trash", destructive: true, run: () => void discard() },
  ]);

  const exerciseActions = $derived.by((): ActionItem[] => {
    const entry = exercise;
    if (!entry) {
      return [];
    }
    const started = entry.sets.some(isSetCompleted);
    return [
      { label: "Immagini e tecnica", icon: "info", run: () => (detailOpen = true) },
      {
        label: entry.note ? "Modifica la nota" : "Aggiungi una nota",
        icon: "note-pencil",
        run: () => openExerciseNote(entry),
      },
      {
        label: "Aggiungi una serie",
        icon: "plus",
        disabled: entry.sets.length >= limits.sets.max,
        run: () => void workout.addSet(entry.id),
      },
      {
        label: "Sostituisci con un altro",
        hint: started ? "Non disponibile: ha già serie completate" : undefined,
        icon: "swap",
        disabled: started,
        run: () => {
          replaceEntryId = entry.id;
          replaceOpen = true;
        },
      },
      entry.skipped
        ? { label: "Riprendi l'esercizio", icon: "arrow-counter-clockwise", run: () => void workout.unskipExercise(entry.id) }
        : {
            label: "Salta l'esercizio",
            hint: "Resta nell'allenamento e conta come non eseguito",
            icon: "skip-forward",
            disabled: !isExercisePending(entry),
            run: () => void workout.skipExercise(entry.id),
          },
      {
        label: "Togli dall'allenamento",
        icon: "trash",
        destructive: true,
        run: () => void removeExercise(entry),
      },
    ];
  });
</script>

<div class="session">
  <header class="top">
    <IconButton icon="caret-down" label="Riduci l'allenamento" variant="filled" onclick={() => router.back()} />
    <h1 class="top-title">{session.planName}</h1>
    <IconButton icon="dots-three" label="Azioni dell'allenamento" variant="filled" onclick={() => (sessionMenuOpen = true)} />
  </header>

  <section class="clock" aria-label="Tempo e avanzamento">
    <div class="clock-row">
      <div>
        <p class="elapsed num" class:paused>{formatClock(elapsedSeconds(session, now))}</p>
        <p class="status">
          {#if paused}<Icon name="pause-fill" /> In pausa{:else}In corso{/if} · {done} di {planned} serie
        </p>
      </div>
      <button
        type="button"
        class="pause"
        class:paused
        aria-label={paused ? "Riprendi l'allenamento" : "Metti in pausa l'allenamento"}
        onclick={() => void (paused ? workout.resume() : workout.pause())}
      >
        <Icon name={paused ? "play-fill" : "pause-fill"} />
      </button>
    </div>
    <ProgressBar value={planned > 0 ? done / planned : 0} label="Serie completate" valueText="{done} su {planned}" size="sm" />
  </section>

  {#if exercise}
    <nav class="exercise-nav" aria-label="Esercizi">
      <IconButton
        icon="caret-left"
        label="Esercizio precedente"
        disabled={index === 0}
        onclick={() => void workout.select(index - 1)}
      />
      <button type="button" class="nav-title" onclick={() => (listOpen = true)}>
        Esercizio {index + 1} di {count}
        <Icon name="caret-down" />
      </button>
      <IconButton
        icon="caret-right"
        label="Esercizio successivo"
        disabled={index >= count - 1}
        onclick={() => void workout.select(index + 1)}
      />
    </nav>

    <ExerciseView
      {session}
      {exercise}
      {now}
      ondetail={() => (detailOpen = true)}
      onmenu={() => (exerciseMenuOpen = true)}
      onnote={() => openExerciseNote(exercise)}
      onunskip={() => void workout.unskipExercise(exercise.id)}
      oneditset={(setIndex) => openSet(exercise.id, setIndex)}
      onchangeset={(setIndex, values) => changeSet(exercise.id, setIndex, values)}
      onremoveset={(setIndex) => void workout.removeSet(exercise.id, setIndex)}
      onaddset={() => void workout.addSet(exercise.id)}
      oncompletewithouttimer={() => void complete(exercise)}
    />
  {:else}
    <EmptyState icon="list-plus" title="Scegli gli esercizi" level={2}>
      Aggiungi dal catalogo quelli che vuoi fare: puoi aggiungerne altri in qualunque momento.
      {#snippet actions()}
        <Button size="lg" full icon="list-plus" onclick={() => (addOpen = true)}>Aggiungi esercizi</Button>
      {/snippet}
    </EmptyState>
  {/if}

  {#if session.note}
    <button type="button" class="session-note" onclick={openSessionNote}>
      <span class="session-note-title">Nota dell'allenamento</span>
      <span>{session.note}</span>
    </button>
  {/if}
</div>

<!-- Senza esercizi l'unica azione è nella pagina: il pannello serve solo per riprendere dalla pausa. -->
{#if count > 0 || paused}
  <SessionPanel
    {session}
    {now}
    {primary}
    onresume={() => void workout.resume()}
    onfinishtimer={() => void finishTimer()}
    oncanceltimer={() => void cancelTimer()}
    onadjustrest={(delta) => void workout.adjustRest(delta)}
    onskiprest={() => void workout.skipRest()}
  />
{/if}

<ActionSheet bind:open={sessionMenuOpen} title="Allenamento" items={sessionActions} />
<ActionSheet bind:open={exerciseMenuOpen} title={exercise?.exerciseName ?? "Esercizio"} items={exerciseActions} />

<ExerciseListSheet
  bind:open={listOpen}
  {session}
  onselect={(target) => void workout.select(target)}
  onadd={() => (addOpen = true)}
/>

<ExercisePickerSheet
  bind:open={addOpen}
  title="Aggiungi esercizi"
  description="Partono con i valori dell'ultima volta, oppure con quelli proposti."
  excluded={presentIds}
  excludedLabel="Già nell'allenamento"
  onpick={(ids) => void workout.addExercises(ids)}
/>

<ExercisePickerSheet
  bind:open={replaceOpen}
  title="Sostituisci l'esercizio"
  description={exercise ? `Al posto di ${exercise.exerciseName}.` : undefined}
  mode="single"
  excluded={presentIds}
  excludedLabel="Già nell'allenamento"
  onpick={([id]) => {
    if (id && replaceEntryId) {
      void workout.replaceExercise(replaceEntryId, id);
    }
  }}
/>

<ExerciseDetailSheet bind:open={detailOpen} exerciseId={exercise?.exerciseId ?? null} fallbackName={exercise?.exerciseName} />

<NoteSheet
  bind:open={noteOpen}
  title={noteTarget?.title ?? "Nota"}
  value={noteTarget?.value ?? ""}
  maxlength={noteTarget?.maxlength ?? limits.exerciseNote}
  onsave={(text) => {
    const target = noteTarget;
    if (target?.entryId) {
      void workout.setExerciseNote(target.entryId, text);
    } else if (target) {
      void workout.setSessionNote(text);
    }
  }}
/>

<SetEditSheet
  bind:open={setOpen}
  exercise={setExercise}
  setIndex={setTarget?.setIndex ?? 0}
  intro={setTarget?.intro}
  durationLocked={!!setTarget && session.setTimer?.entryId === setTarget.entryId && session.setTimer.setIndex === setTarget.setIndex}
  onchange={(values) => {
    if (setTarget) {
      changeSet(setTarget.entryId, setTarget.setIndex, values);
    }
  }}
  onremove={() => {
    if (setTarget) {
      void workout.removeSet(setTarget.entryId, setTarget.setIndex);
    }
  }}
/>

<style>
  .session {
    display: grid;
    align-content: start;
    gap: var(--space-5);
    max-width: var(--content-max);
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + var(--space-2)) var(--page-padding) var(--space-6);
  }

  .top {
    display: grid;
    grid-template-columns: var(--touch) minmax(0, 1fr) var(--touch);
    align-items: center;
    gap: var(--space-2);
  }

  .top-title {
    overflow: hidden;
    font-size: 17px;
    font-weight: 700;
    text-align: center;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .clock {
    display: grid;
    gap: var(--space-3);
  }

  .clock-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
  }

  .elapsed {
    font-size: 52px;
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1;
  }

  .elapsed.paused {
    color: var(--text-2);
  }

  .status {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-top: var(--space-2);
    color: var(--text-2);
    font-size: 15px;
    font-weight: 550;
  }

  .pause {
    display: grid;
    flex: none;
    place-items: center;
    width: 60px;
    height: 60px;
    border-radius: var(--radius-full);
    background: var(--fill-strong);
    color: var(--text);
    font-size: 26px;
    transition: transform var(--duration-fast) var(--ease-out);
  }

  .pause.paused {
    background: var(--accent);
    color: var(--on-accent);
  }

  .pause:active {
    transform: scale(0.94);
  }

  .exercise-nav {
    display: grid;
    grid-template-columns: var(--touch) minmax(0, 1fr) var(--touch);
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .nav-title {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--touch);
    border-radius: var(--radius-md);
    color: var(--text);
    font-size: 16px;
    font-weight: 700;
  }

  .nav-title :global(svg) {
    color: var(--text-2);
  }

  .session-note {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--card);
    color: var(--text);
    font-size: 15px;
    line-height: 1.45;
    text-align: left;
    white-space: pre-line;
  }

  .session-note-title {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }
</style>
