<script lang="ts">
  import { tick } from "svelte";
  import { getExercise } from "../../lib/domain/catalog";
  import type { PlanExercise } from "../../lib/domain/types";
  import { describePlanEntry, describeRest } from "../../lib/ui/describe";
  import { partSeparator } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import { type ItemBox, reorderShift, reorderTarget } from "../../lib/ui/reorder";
  import ExerciseImages from "../exercises/ExerciseImages.svelte";

  interface Props {
    exercises: readonly PlanExercise[];
    /** Tocco sulla riga: apre i valori dell'esercizio. */
    onopen: (entryId: string) => void;
    onmove: (entryId: string, toIndex: number) => void;
  }

  let { exercises, onopen, onmove }: Props = $props();

  interface Drag {
    entryId: string;
    pointerId: number;
    from: number;
    to: number;
    /** Spostamento del dito dall'inizio, in pixel di pagina (conta anche lo scorrimento). */
    offset: number;
    boxes: ItemBox[];
    startY: number;
  }

  let list = $state<HTMLOListElement>();
  let drag = $state.raw<Drag | null>(null);
  let announcement = $state("");
  let pointerY = 0;
  let frame = 0;

  function exerciseName(entry: PlanExercise): string {
    return getExercise(entry.exerciseId)?.name ?? entry.exerciseId;
  }

  function begin(event: PointerEvent, entry: PlanExercise, index: number): void {
    if (!list || drag || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    const boxes = [...list.children].map((child) => {
      const rect = child.getBoundingClientRect();
      return { top: rect.top + window.scrollY, height: rect.height };
    });
    pointerY = event.clientY;
    drag = {
      entryId: entry.id,
      pointerId: event.pointerId,
      from: index,
      to: index,
      offset: 0,
      boxes,
      startY: event.clientY + window.scrollY,
    };
    frame = requestAnimationFrame(autoScroll);
  }

  function follow(event: PointerEvent): void {
    if (drag?.pointerId === event.pointerId) {
      pointerY = event.clientY;
      update();
    }
  }

  function update(): void {
    if (drag) {
      const offset = pointerY + window.scrollY - drag.startY;
      drag = { ...drag, offset, to: reorderTarget(drag.boxes, drag.from, offset) };
    }
  }

  /** Vicino ai bordi dello schermo la pagina scorre da sola, per portare l'esercizio lontano. */
  function autoScroll(): void {
    if (!drag) {
      return;
    }
    const edge = 88;
    const top = list?.closest(".editor")?.querySelector(".bar")?.getBoundingClientRect().bottom ?? 0;
    const bottom = window.innerHeight;
    const speed =
      pointerY < top + edge
        ? -Math.ceil((top + edge - pointerY) / 6)
        : pointerY > bottom - edge
          ? Math.ceil((pointerY - (bottom - edge)) / 6)
          : 0;
    if (speed !== 0) {
      window.scrollBy(0, speed);
      update();
    }
    frame = requestAnimationFrame(autoScroll);
  }

  function drop(event: PointerEvent): void {
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    cancelAnimationFrame(frame);
    const { entryId, from, to } = drag;
    drag = null;
    if (to !== from) {
      move(entryId, to);
    }
  }

  function move(entryId: string, to: number): void {
    const entry = exercises.find((item) => item.id === entryId);
    onmove(entryId, to);
    if (entry) {
      announcement = `${exerciseName(entry)}: posizione ${to + 1} di ${exercises.length}.`;
    }
  }

  /** Con la tastiera: frecce su e giù sulla maniglia. */
  async function moveWithKeys(event: KeyboardEvent, entry: PlanExercise, index: number): Promise<void> {
    const to = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : null;
    if (to === null || to < 0 || to >= exercises.length) {
      return;
    }
    event.preventDefault();
    move(entry.id, to);
    await tick();
    list?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(entry.id)}"] .handle`)?.focus();
  }

  function shift(index: number): number {
    if (!drag) {
      return 0;
    }
    return index === drag.from
      ? drag.offset
      : reorderShift(index, drag.from, drag.to, drag.boxes[drag.from]?.height ?? 0);
  }
</script>

<ol class="list" class:dragging={drag !== null} bind:this={list} aria-label="Esercizi della scheda">
  {#each exercises as entry, index (entry.id)}
    {@const exercise = getExercise(entry.exerciseId)}
    <li
      class="item"
      class:lifted={drag?.entryId === entry.id}
      data-entry={entry.id}
      style:transform={drag ? `translate3d(0, ${shift(index)}px, 0)` : undefined}
    >
      <button
        type="button"
        class="handle"
        aria-label={`Cambia posizione a ${exerciseName(entry)}, ora ${index + 1} di ${exercises.length}: frecce su e giù`}
        onpointerdown={(event) => begin(event, entry, index)}
        onpointermove={follow}
        onpointerup={drop}
        onpointercancel={drop}
        onkeydown={(event) => moveWithKeys(event, entry, index)}
      >
        <Icon name="dots-six-vertical" />
      </button>
      <button type="button" class="row" onclick={() => onopen(entry.id)}>
        {#if exercise}<ExerciseImages {exercise} variant="thumb" />{/if}
        <span class="text">
          <span class="name">{exerciseName(entry)}</span>
          <span class="meta">
            <span>{describePlanEntry(entry)}</span>{partSeparator}<span>{describeRest(entry.restSeconds)}</span>
          </span>
        </span>
        <span class="chevron"><Icon name="caret-right" /></span>
      </button>
    </li>
  {/each}
</ol>
<p class="visually-hidden" aria-live="polite">{announcement}</p>

<style>
  .list {
    display: grid;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .item {
    position: relative;
    display: flex;
    align-items: stretch;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .item + .item::before {
    position: absolute;
    top: 0;
    right: 0;
    left: calc(44px + 48px + var(--space-3));
    height: 1px;
    background: var(--separator);
    content: "";
  }

  /* Mentre si trascina, le altre righe scivolano per fare posto. */
  .dragging .item {
    transition: transform var(--duration-base) var(--ease-out);
  }

  .dragging .item.lifted {
    z-index: 2;
    background: var(--raised);
    box-shadow: var(--shadow-raised);
    transition: none;
  }

  .lifted::before,
  .lifted + .item::before {
    display: none;
  }

  .handle {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    color: var(--text-3);
    font-size: 20px;
    cursor: grab;
    touch-action: none;
    -webkit-touch-callout: none;
    user-select: none;
  }

  .lifted .handle {
    color: var(--accent-text);
    cursor: grabbing;
  }

  .row {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    min-height: 68px;
    padding: var(--space-2) var(--space-3) var(--space-2) 0;
    color: var(--text);
    text-align: left;
  }

  .text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .name {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
  }

  .meta {
    color: var(--text-2);
    font-size: 14px;
  }

  .meta span {
    white-space: nowrap;
  }

  .chevron {
    flex: none;
    color: var(--text-3);
  }
</style>
