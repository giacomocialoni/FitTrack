<script lang="ts">
  import { backOut, cubicOut } from "svelte/easing";
  import { slide, type TransitionConfig } from "svelte/transition";
  import { getExercise } from "../../lib/domain/catalog";
  import { isSetCompleted, lastPerformance } from "../../lib/domain/sessions";
  import { limits, type Session, type SessionExercise, type SessionSet } from "../../lib/domain/types";
  import { isUpNext, openSetIndex, reusableSetValues, type SetValues } from "../../lib/domain/workout";
  import { app } from "../../lib/state/app.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { describeRest, describeSet, describeSetParts, describeTarget, type SetParts } from "../../lib/ui/describe";
  import { formatShortDate } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import { motion, reducedMotion } from "../../lib/ui/motion.svelte";
  import { type SwipeStep, swipeHandlers } from "../../lib/ui/swipe";
  import ExerciseImages from "../exercises/ExerciseImages.svelte";

  interface Props {
    session: Session;
    exercise: SessionExercise;
    now: number;
    /** Swipe su immagine e nome: all'esercizio prima o dopo. */
    onswipe: (step: SwipeStep) => void;
    ondetail: () => void;
    onmenu: () => void;
    onnote: () => void;
    onunskip: () => void;
    oneditset: (setIndex: number) => void;
    onchangeset: (setIndex: number, values: SetValues) => void;
    onaddset: () => void;
  }

  let { session, exercise, now, onswipe, ondetail, onmenu, onnote, onunskip, oneditset, onchangeset, onaddset }: Props =
    $props();

  const catalog = $derived(getExercise(exercise.exerciseId));
  const last = $derived(lastPerformance(exercise.exerciseId, app.data.sessions));
  const openIndex = $derived(exercise.skipped ? -1 : openSetIndex(exercise));
  const timing = $derived(session.setTimer?.entryId === exercise.id);
  const swipe = swipeHandlers((step) => onswipe(step));

  // Larga finché l'esercizio è da iniziare, quando serve ripassare il movimento; poi lascia posto alle serie.
  const large = $derived(!exercise.skipped && !exercise.sets.some(isSetCompleted));

  // «Ultima volta»: le serie fatte allora, ognuna accanto a quella di oggi con lo stesso numero.
  const lastSets = $derived(
    last
      ? last.exercise.sets.flatMap((set, index) => {
          const parts = isSetCompleted(set) ? describeSetParts(last.exercise, index, true) : null;
          return parts ? [{ parts, values: reusableSetValues(last.exercise, index, exercise.measure) }] : [];
        })
      : [],
  );
  const extraSets = $derived(lastSets.slice(exercise.sets.length).map((item) => item.parts.main));

  function partsText(parts: SetParts): string {
    return parts.detail ? `${parts.main} · ${parts.detail}` : parts.main;
  }

  /** Vero se copiare quei valori cambierebbe la serie: se sono già gli stessi non c'è nulla da toccare. */
  function differs(values: SetValues, set: SessionSet): boolean {
    const current = set as unknown as Record<string, unknown>;
    return Object.entries(values).some(([key, value]) => current[key] !== value);
  }

  // Quella accanto alla serie da fare si tocca per riusarne i valori (§6.6).
  // La conferma vale per quella serie: se la si completa subito, non passa alla prossima.
  let copiedIndex = $state<number | null>(null);
  const copied = $derived(copiedIndex === openIndex);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  function reuse(values: SetValues): void {
    onchangeset(openIndex, values);
    copiedIndex = openIndex;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copiedIndex = null), 1500);
  }

  $effect(() => () => clearTimeout(copiedTimer));

  /** La spunta arriva con un rimbalzo, e attorno si allarga un'onda verde. */
  function stamp(_node: Element): TransitionConfig {
    return {
      duration: motion(460),
      css: (t) => {
        const wave = cubicOut(t);
        return `
          transform: scale(${0.3 + 0.7 * backOut(Math.min(1, t * 1.4))});
          box-shadow: 0 0 0 ${12 * wave}px color-mix(in srgb, var(--success) ${50 * (1 - wave)}%, transparent);
        `;
      },
    };
  }

  // Con tante serie, quella da fare torna in vista da sola sopra il pannello.
  let list = $state<HTMLElement>();
  $effect(() => {
    const row = list?.children[openIndex];
    if (!row) {
      return;
    }
    const frame = requestAnimationFrame(() =>
      row.scrollIntoView({ block: "nearest", behavior: reducedMotion.current ? "auto" : "smooth" }),
    );
    return () => cancelAnimationFrame(frame);
  });
</script>

<section class="exercise" aria-labelledby="exercise-name">
  <div class="intro" role="presentation" {...swipe}>
    {#if catalog && large}
      <div class="hero" transition:slide={{ duration: motion(280) }}>
        <ExerciseImages
          exercise={catalog}
          action={{ label: `Immagini e tecnica: ${exercise.exerciseName}`, run: ondetail }}
        />
      </div>
    {/if}
    <div class="heading">
      {#if catalog && !large}
        <div class="mini" transition:slide={{ axis: "x", duration: motion(280) }}>
          <ExerciseImages
            exercise={catalog}
            variant="small"
            action={{ label: `Immagini e tecnica: ${exercise.exerciseName}`, run: ondetail }}
          />
        </div>
      {/if}
      <div class="titles">
        {#if isUpNext(session, now)}<p class="up-next">Prossimo esercizio</p>{/if}
        <h2 id="exercise-name">{exercise.exerciseName}</h2>
        <p class="target">
          <span>{describeTarget(exercise)}</span>
          <span>{describeRest(exercise.restSeconds)}</span>
        </p>
      </div>
      <IconButton icon="dots-three" label="Azioni: {exercise.exerciseName}" onclick={onmenu} />
    </div>
  </div>

  {#if exercise.note || last?.exercise.note}
    <div class="notes">
      {#if exercise.note}
        <button type="button" class="note" aria-label="Nota: {exercise.note}. Modifica" onclick={onnote}>
          <Icon name="note-pencil" />
          <span>{exercise.note}</span>
        </button>
      {/if}
      {#if last?.exercise.note}
        <p class="note past"><Icon name="clock-counter-clockwise" /><span>{last.exercise.note}</span></p>
      {/if}
    </div>
  {/if}

  {#if exercise.skipped}
    <div class="skipped" role="status">
      <Icon name="skip-forward" />
      <p>Saltato: resta nell'allenamento e conta come non eseguito.</p>
      <Button variant="secondary" size="sm" onclick={onunskip}>Riprendi</Button>
    </div>
  {/if}

  <div class="sets">
    <div class="sets-head" aria-hidden="true">
      <span>Serie</span>
      <span>{last ? `Ultima volta · ${formatShortDate(new Date(last.session.startedAt))}` : "Prima volta"}</span>
    </div>
    <div class="rows">
      <!-- La fascia arancio scivola sulla serie da fare. -->
      <span class="cursor" class:shown={openIndex >= 0} style:--open={Math.max(0, openIndex)} aria-hidden="true"></span>
      <ol aria-label="Serie" bind:this={list}>
        {#each exercise.sets as set, index (index)}
          {@const done = isSetCompleted(set)}
          {@const active = index === openIndex}
          {@const parts = describeSetParts(exercise, index)}
          {@const past = lastSets[index]}
          {@const values = active && !timing ? past?.values : null}
          <li
            class="set"
            class:done
            class:active
            aria-current={active ? "step" : undefined}
            transition:slide={{ duration: motion(220) }}
          >
            <button
              type="button"
              class="set-row"
              aria-label="Serie {index + 1}, {done ? 'completata' : 'da fare'}: {describeSet(exercise, index)}. Modifica"
              onclick={() => oneditset(index)}
            >
              <span class="number">
                {#if done}
                  <span class="check" in:stamp><Icon name="check" /></span>
                {:else}{index + 1}{/if}
              </span>
              <span class="set-text">{parts?.main}{#if parts?.detail}<small>{parts.detail}</small>{/if}</span>
            </button>
            {#if past && values && (copied || differs(values, set))}
              <button
                type="button"
                class="last-set reuse"
                class:copied
                aria-label="Usa i valori dell'ultima volta nella serie {index + 1}: {partsText(past.parts)}"
                onclick={() => reuse(values)}
              >
                {#if copied}<Icon name="check" size={14} />{/if}{past.parts.main}{#if past.parts.detail}<small>{past.parts.detail}</small>{/if}
              </button>
            {:else if past}
              <p class="last-set">
                <span class="visually-hidden">Ultima volta:</span>
                {past.parts.main}{#if past.parts.detail}<small>{past.parts.detail}</small>{/if}
              </p>
            {:else if last}
              <p class="last-set" aria-hidden="true">—</p>
            {/if}
          </li>
        {/each}
      </ol>
    </div>
    {#if extraSets.length > 0}
      <p class="extra">
        L'ultima volta {extraSets.length === 1 ? "un'altra serie" : `altre ${extraSets.length} serie`}: {extraSets.join(", ")}.
      </p>
    {/if}
    <p class="visually-hidden" role="status">{copied ? `Valori copiati nella serie ${openIndex + 1}.` : ""}</p>
  </div>

  <div class="actions">
    <Button variant="secondary" size="sm" icon="plus" disabled={exercise.sets.length >= limits.sets.max} onclick={onaddset}>
      Aggiungi serie
    </Button>
    <Button variant="secondary" size="sm" icon="note-pencil" onclick={onnote}>
      {exercise.note ? "Modifica nota" : "Aggiungi nota"}
    </Button>
  </div>
</section>

<style>
  .exercise {
    --row: 48px;

    display: grid;
    gap: var(--space-3);
  }

  /* Swipe orizzontale per cambiare esercizio: lo scorrimento verticale resta della pagina. */
  .intro {
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }

  .hero {
    padding-bottom: var(--space-3);
  }

  .heading {
    display: flex;
    align-items: center;
  }

  .mini {
    flex: none;
    width: 80px;
    margin-right: var(--space-3);
  }

  .titles {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
  }

  .up-next {
    color: var(--accent-text);
    font-size: 14px;
    font-weight: 700;
  }

  h2 {
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }

  /*
   * Va a capo solo tra le parti, mai dentro "1 min 30 s". Il punto sta nel margine di ogni parte:
   * a inizio riga cade fuori dal ritaglio, così non resta mai appeso.
   */
  .target {
    --dot: 0.8em;

    display: flex;
    flex-wrap: wrap;
    margin-left: calc(-1 * var(--dot));
    clip-path: inset(0 0 0 var(--dot));
    color: var(--text-2);
    font-size: 15px;
    line-height: 1.35;
  }

  .target span {
    white-space: nowrap;
  }

  .target span::before {
    display: inline-block;
    width: var(--dot);
    text-align: center;
    content: "·";
  }

  .notes {
    display: grid;
    gap: var(--space-2);
  }

  /* L'area di tocco arriva a 44 px senza cambiare l'aspetto. */
  .note {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    color: var(--text);
    font-size: 15px;
    line-height: 1.4;
    text-align: left;
    white-space: pre-line;
  }

  button.note::after {
    position: absolute;
    inset: -12px 0;
    content: "";
  }

  .note :global(svg) {
    flex: none;
    margin-top: 3px;
    color: var(--text-2);
  }

  .note.past {
    color: var(--text-2);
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

  .sets-head {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-1);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
  }

  .rows {
    position: relative;
  }

  .cursor {
    position: absolute;
    top: 0;
    right: calc(-1 * var(--space-3));
    left: calc(-1 * var(--space-3));
    height: var(--row);
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    opacity: 0;
    transform: translateY(calc(var(--open) * var(--row)));
    transition:
      opacity var(--duration-base) var(--ease-out),
      transform var(--duration-spring) var(--ease-spring);
  }

  .cursor.shown {
    opacity: 1;
  }

  /* Sopra il pannello resta un po' d'aria quando la riga torna in vista da sola. */
  .set {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--row);
    scroll-margin: var(--space-6) 0 calc(var(--session-panel, 0px) + var(--space-3));
  }

  .set-row {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    height: 100%;
    border-radius: var(--radius-sm);
    color: var(--text-2);
    text-align: left;
  }

  .set-row:active {
    opacity: 0.6;
  }

  .active .set-row,
  .done .set-row {
    color: var(--text);
  }

  .number {
    display: grid;
    flex: none;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-full);
    background: var(--fill);
    color: var(--text);
    font-size: 15px;
    font-weight: 700;
    transition: background-color var(--duration-base) var(--ease-out);
  }

  .active .number {
    background: var(--accent);
    color: var(--on-accent);
  }

  .done .number {
    background: var(--success);
    color: var(--bg);
  }

  /* Grande quanto il cerchio, da cui parte l'onda. */
  .check {
    display: grid;
    place-self: stretch;
    place-items: center;
    border-radius: inherit;
  }

  .set-text {
    overflow: hidden;
    font-size: 17px;
    font-weight: 650;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    margin-left: var(--space-2);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
  }

  .last-set {
    flex: none;
    color: var(--text-2);
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
  }

  /* Disegnata bassa, ma con un'area di tocco alta come la riga. */
  .reuse {
    position: relative;
    display: flex;
    align-items: center;
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--control-border);
    border-radius: var(--radius-sm);
    color: var(--text);
    transition:
      background-color var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out);
  }

  .reuse::after {
    position: absolute;
    inset: -8px;
    content: "";
  }

  .reuse:active {
    transform: scale(0.95);
  }

  .reuse :global(svg) {
    margin-right: var(--space-1);
  }

  .reuse.copied {
    border-color: transparent;
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .extra {
    margin-top: var(--space-3);
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.4;
  }

  .actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
</style>
