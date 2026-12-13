<script lang="ts">
  import { exerciseCatalog } from "../../lib/domain/catalog";
  import { type MuscleGroup, muscleGroups } from "../../lib/domain/types";
  import Button from "../../lib/ui/Button.svelte";
  import Chip from "../../lib/ui/Chip.svelte";
  import { measureLabels } from "../../lib/ui/describe";
  import Icon from "../../lib/ui/Icon.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import ExerciseImages from "./ExerciseImages.svelte";

  interface Props {
    open: boolean;
    title: string;
    description?: string;
    /** multiple: se ne scelgono più d'uno e si conferma; single: il tocco sceglie subito. */
    mode?: "multiple" | "single";
    /** Già presenti: si vedono ma non si possono scegliere. */
    excluded?: ReadonlySet<string>;
    excludedLabel?: string;
    onpick: (exerciseIds: string[]) => void;
  }

  let {
    open = $bindable(false),
    title,
    description,
    mode = "multiple",
    excluded = new Set<string>(),
    excludedLabel = "Già presente",
    onpick,
  }: Props = $props();

  let query = $state("");
  let group = $state<MuscleGroup | null>(null);
  /** Nell'ordine in cui sono stati scelti: è l'ordine in cui verranno aggiunti. */
  let selected = $state<string[]>([]);

  function normalize(text: string): string {
    return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("it-IT");
  }

  const searchable = exerciseCatalog.map((exercise) => ({
    exercise,
    text: normalize(`${exercise.name} ${exercise.primaryMuscle} ${exercise.group}`),
  }));

  const results = $derived.by(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return searchable
      .filter(({ exercise, text }) => (group === null || exercise.group === group) && words.every((word) => text.includes(word)))
      .map(({ exercise }) => exercise);
  });

  function toggle(id: string): void {
    selected = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
  }

  function pick(ids: string[]): void {
    open = false;
    onpick(ids);
  }

  function reset(): void {
    query = "";
    group = null;
    selected = [];
  }
</script>

{#snippet confirmButton()}
  <Button size="lg" full disabled={selected.length === 0} onclick={() => pick(selected)}>
    {#if selected.length === 0}
      Scegli uno o più esercizi
    {:else if selected.length === 1}
      Aggiungi 1 esercizio
    {:else}
      Aggiungi {selected.length} esercizi
    {/if}
  </Button>
{/snippet}

<Sheet bind:open {title} {description} tall onclose={reset} actions={mode === "multiple" ? confirmButton : undefined}>
  <div class="filters">
    <TextField bind:value={query} label="Cerca" placeholder="Nome o muscolo" inputmode="search" />
    <div class="groups" role="group" aria-label="Gruppo muscolare">
      <Chip label="Tutti" selected={group === null} onclick={() => (group = null)} />
      {#each muscleGroups as item (item)}
        <Chip label={item} selected={group === item} onclick={() => (group = group === item ? null : item)} />
      {/each}
    </div>
  </div>

  {#if results.length === 0}
    <p class="empty">Nessun esercizio trovato. Prova con un'altra parola o un altro gruppo.</p>
  {:else}
    <ul class="results" aria-label="Esercizi">
      {#each results as exercise (exercise.id)}
        {@const taken = excluded.has(exercise.id)}
        {@const chosen = selected.includes(exercise.id)}
        <li>
          <button
            type="button"
            class="result"
            class:chosen
            disabled={taken}
            aria-pressed={mode === "multiple" && !taken ? chosen : undefined}
            onclick={() => (mode === "multiple" ? toggle(exercise.id) : pick([exercise.id]))}
          >
            <ExerciseImages {exercise} variant="thumb" />
            <span class="text">
              <span class="name">{exercise.name}</span>
              <span class="meta">{taken ? excludedLabel : `${exercise.group} · ${measureLabels[exercise.measure]}`}</span>
            </span>
            {#if mode === "multiple" && !taken}
              <span class="check" aria-hidden="true">{#if chosen}<Icon name="check" />{/if}</span>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</Sheet>

<style>
  .filters {
    position: sticky;
    top: calc(-1 * var(--space-2));
    z-index: 1;
    display: grid;
    gap: var(--space-3);
    margin: calc(-1 * var(--space-2)) calc(-1 * var(--space-5)) 0;
    padding: var(--space-2) var(--space-5) var(--space-3);
    background: var(--raised);
  }

  .groups {
    display: flex;
    gap: var(--space-2);
    margin: 0 calc(-1 * var(--space-5));
    padding: var(--space-1) var(--space-5);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .groups::-webkit-scrollbar {
    display: none;
  }

  .results {
    display: grid;
  }

  .result {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 64px;
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--separator);
    color: var(--text);
    text-align: left;
  }

  .result:disabled {
    opacity: 0.5;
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

  .check {
    display: grid;
    flex: none;
    place-items: center;
    width: 28px;
    height: 28px;
    border: 2px solid var(--control-border);
    border-radius: var(--radius-full);
    color: var(--on-accent);
    font-size: 16px;
  }

  .chosen .check {
    border-color: var(--accent);
    background: var(--accent);
  }

  .empty {
    padding: var(--space-6) 0;
    color: var(--text-2);
    text-align: center;
  }
</style>
