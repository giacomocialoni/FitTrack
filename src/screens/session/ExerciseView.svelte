<script lang="ts">
  import { getExercise } from "../../lib/domain/catalog";
  import { isSetCompleted, lastPerformance } from "../../lib/domain/sessions";
  import { limits, type Session, type SessionExercise } from "../../lib/domain/types";
  import { openSetIndex, reusableSetValues, type SetValues, setBlock } from "../../lib/domain/workout";
  import { app } from "../../lib/state/app.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { describeRest, describeSet, describeTarget } from "../../lib/ui/describe";
  import { formatLongDate } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import ExerciseImages from "../exercises/ExerciseImages.svelte";
  import SetEditor from "./SetEditor.svelte";

  interface Props {
    session: Session;
    exercise: SessionExercise;
    now: number;
    ondetail: () => void;
    onmenu: () => void;
    onnote: () => void;
    onunskip: () => void;
    oneditset: (setIndex: number) => void;
    onchangeset: (setIndex: number, values: SetValues) => void;
    onremoveset: (setIndex: number) => void;
    onaddset: () => void;
    /** Serie a tempo o cardio registrata senza usare il timer. */
    oncompletewithouttimer: () => void;
  }

  let {
    session,
    exercise,
    now,
    ondetail,
    onmenu,
    onnote,
    onunskip,
    oneditset,
    onchangeset,
    onremoveset,
    onaddset,
    oncompletewithouttimer,
  }: Props = $props();

  const catalog = $derived(getExercise(exercise.exerciseId));
  const last = $derived(lastPerformance(exercise.exerciseId, app.data.sessions));
  const openIndex = $derived(exercise.skipped ? -1 : openSetIndex(exercise));
  const timing = $derived(session.setTimer?.entryId === exercise.id);
  const blocked = $derived(setBlock(session, exercise.id, now));

  // «Ultima volta»: ogni serie fatta si tocca per riusarne i valori nella serie da fare (§6.6).
  const lastSets = $derived(
    last
      ? last.exercise.sets.flatMap((set, index) =>
          isSetCompleted(set)
            ? [{ index, text: describeSet(last.exercise, index), values: reusableSetValues(last.exercise, index, exercise.measure) }]
            : [],
        )
      : [],
  );
  const canReuse = $derived(openIndex >= 0 && !timing);
  // Con l'esercizio, perché passando a un altro questa vista resta la stessa.
  let copied = $state<{ entryId: string; index: number; message: string } | null>(null);
  const copiedIndex = $derived(copied?.entryId === exercise.id ? copied.index : null);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  function reuse(index: number, values: SetValues): void {
    onchangeset(openIndex, values);
    copied = { entryId: exercise.id, index, message: `Valori copiati nella serie ${openIndex + 1}.` };
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied = null), 1500);
  }

  $effect(() => () => clearTimeout(copiedTimer));
</script>

<section class="exercise" aria-labelledby="exercise-name">
  {#if catalog}
    <ExerciseImages
      exercise={catalog}
      action={{ label: `Immagini e tecnica: ${exercise.exerciseName}`, run: ondetail }}
    />
  {/if}

  <div class="heading">
    <div class="titles">
      <h2 id="exercise-name">{exercise.exerciseName}</h2>
      <!-- Va a capo solo tra le parti, mai dentro "1 min 30 s". -->
      <p class="target">
        <span>{exercise.group}</span> · <span>{describeTarget(exercise)}</span> ·
        <span>{describeRest(exercise.restSeconds)}</span>
      </p>
    </div>
    <IconButton icon="dots-three" label="Azioni: {exercise.exerciseName}" variant="filled" onclick={onmenu} />
  </div>

  {#if exercise.skipped}
    <div class="skipped" role="status">
      <Icon name="skip-forward" />
      <p>Saltato: resta nell'allenamento e conta come non eseguito.</p>
      <Button variant="secondary" size="sm" onclick={onunskip}>Riprendi</Button>
    </div>
  {/if}

  <button type="button" class="note" class:empty={!exercise.note} onclick={onnote}>
    <Icon name="note-pencil" />
    <span>{exercise.note || "Aggiungi una nota all'esercizio"}</span>
  </button>

  {#if last}
    <div class="last">
      <p class="last-title">Ultima volta · {formatLongDate(new Date(last.session.startedAt))}</p>
      <ul class="last-sets">
        {#each lastSets as item, position (item.index)}
          {@const values = item.values}
          <!-- La serie con lo stesso numero di quella da fare è in evidenza: è il confronto più diretto. -->
          <li>
            {#if canReuse && values}
              <button
                type="button"
                class="last-set"
                class:match={position === openIndex}
                class:copied={copiedIndex === item.index}
                aria-label="Usa nella serie {openIndex + 1}: {item.text}"
                onclick={() => reuse(item.index, values)}
              >
                {#if copiedIndex === item.index}<Icon name="check" size={14} />{/if}
                {item.text}
              </button>
            {:else}
              <span class="last-set">{item.text}</span>
            {/if}
          </li>
        {/each}
      </ul>
      {#if canReuse && lastSets.some((item) => item.values)}
        <p class="last-hint">Tocca una serie per usarne i valori nella serie {openIndex + 1}.</p>
      {/if}
      {#if last.exercise.note}<p class="last-note">{last.exercise.note}</p>{/if}
      <p class="visually-hidden" role="status">{copied?.message ?? ""}</p>
    </div>
  {/if}

  <ol class="sets" aria-label="Serie">
    {#each exercise.sets as set, index (index)}
      {#if index === openIndex}
        <li class="set active" aria-current="step">
          <div class="active-head">
            <span class="number">{index + 1}</span>
            <p>Serie {index + 1} di {exercise.sets.length}</p>
            {#if exercise.sets.length > 1 && !timing}
              <IconButton icon="x" size="sm" label="Togli la serie {index + 1}" onclick={() => onremoveset(index)} />
            {/if}
          </div>
          <SetEditor
            {exercise}
            setIndex={index}
            showRir
            durationLocked={timing}
            onchange={(values) => onchangeset(index, values)}
          />
          {#if exercise.measure !== "reps" && !timing}
            <Button variant="plain" size="sm" disabled={blocked !== null} onclick={oncompletewithouttimer}>
              Registra senza timer
            </Button>
          {/if}
        </li>
      {:else}
        {@const done = isSetCompleted(set)}
        <li class="set">
          <button
            type="button"
            class="set-row"
            class:done
            aria-label="Serie {index + 1}, {done ? 'completata' : 'da fare'}: {describeSet(exercise, index)}. Modifica"
            onclick={() => oneditset(index)}
          >
            <span class="number">
              {#if done}<Icon name="check" />{:else}{index + 1}{/if}
            </span>
            <span class="set-text">{describeSet(exercise, index)}</span>
            <span class="edit"><Icon name="pencil-simple" /></span>
          </button>
        </li>
      {/if}
    {/each}
  </ol>

  <Button variant="secondary" icon="plus" full disabled={exercise.sets.length >= limits.sets.max} onclick={onaddset}>
    Aggiungi una serie
  </Button>
</section>

<style>
  .exercise {
    display: grid;
    gap: var(--space-4);
  }

  .heading {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
  }

  .titles {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
  }

  h2 {
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }

  .target span {
    white-space: nowrap;
  }

  .target {
    color: var(--text-2);
    font-size: 15px;
    line-height: 1.4;
  }

  .skipped {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--fill);
    color: var(--text-2);
    font-size: 15px;
  }

  .skipped p {
    flex: 1;
  }

  /* L'area di tocco arriva a 44 px senza cambiare l'aspetto. */
  .note {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    padding: var(--space-1) 0;
    color: var(--text);
    font-size: 15px;
    line-height: 1.45;
    text-align: left;
    white-space: pre-line;
  }

  .note::after {
    position: absolute;
    inset: -7px 0;
    content: "";
  }

  .note :global(svg) {
    flex: none;
    margin-top: 3px;
    color: var(--text-2);
  }

  .note.empty {
    color: var(--text-2);
  }

  .last {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--card);
  }

  .last-title {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .last-sets {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-2);
  }

  .last-set {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px var(--space-2);
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    background: var(--fill);
    color: var(--text);
    font-size: 14px;
    font-weight: 600;
    transition:
      background-color var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out);
  }

  /* Disegnati piccoli, ma con un'area di tocco di 44 px. */
  button.last-set {
    position: relative;
    min-height: 32px;
  }

  button.last-set::after {
    position: absolute;
    inset: -6px -2px;
    content: "";
  }

  button.last-set:active {
    transform: scale(0.95);
  }

  .last-set.match {
    border-color: var(--control-border);
  }

  .last-set.copied {
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .last-hint {
    color: var(--text-2);
    font-size: 13px;
    line-height: 1.4;
  }

  .last-note {
    color: var(--text-2);
    font-size: 14px;
    font-style: italic;
    line-height: 1.45;
    white-space: pre-line;
  }

  /* Le serie arrivano ai bordi dello schermo: lo stepper della serie attiva ha tutto lo spazio. */
  .sets {
    display: grid;
    margin: 0 calc(-1 * var(--page-padding));
    border-top: 1px solid var(--separator);
  }

  .set {
    border-bottom: 1px solid var(--separator);
  }

  .set-row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 56px;
    padding: var(--space-2) var(--page-padding);
    color: var(--text-2);
    font-size: 17px;
    text-align: left;
  }

  .set-row.done {
    color: var(--text);
  }

  .set-row:active {
    background: var(--fill);
  }

  .number {
    display: grid;
    flex: none;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: var(--radius-full);
    background: var(--fill);
    color: var(--text);
    font-size: 15px;
    font-weight: 700;
  }

  .done .number {
    background: var(--success);
    color: var(--bg);
  }

  .set-text {
    flex: 1;
    font-weight: 600;
  }

  .edit {
    color: var(--text-3);
    font-size: 18px;
  }

  .active {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3) var(--page-padding) var(--space-2);
    background: var(--accent-soft);
  }

  .active-head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 32px;
  }

  .active-head p {
    flex: 1;
    font-size: 15px;
    font-weight: 700;
  }

  .active .number {
    background: var(--accent);
    color: var(--on-accent);
  }
</style>
