<script lang="ts">
  import { countByGroup, exerciseCatalog, searchExercises } from "../../lib/domain/catalog";
  import { type MuscleGroup, muscleGroups } from "../../lib/domain/types";
  import { router } from "../../lib/state/router.svelte";
  import { tabLabels } from "../../lib/state/routes";
  import Chip from "../../lib/ui/Chip.svelte";
  import { measureLabels } from "../../lib/ui/describe";
  import { partSeparator } from "../../lib/ui/format";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import ExerciseDetailSheet from "./ExerciseDetailSheet.svelte";
  import ExerciseImages from "./ExerciseImages.svelte";

  let query = $state("");
  let group = $state<MuscleGroup | null>(null);
  let detailId = $state<string | null>(null);
  let detailOpen = $state(false);

  const results = $derived(searchExercises(query, group));
  const counts = countByGroup(exerciseCatalog);
  const groups = muscleGroups.filter((item) => counts.has(item));

  function showDetail(exerciseId: string): void {
    detailId = exerciseId;
    detailOpen = true;
  }
</script>

<ScreenHeader title="Esercizi" back={{ label: tabLabels[router.tab], onclick: () => router.back() }} />

<div class="page">
  <div class="filters">
    <TextField bind:value={query} label="Cerca" placeholder="Nome o muscolo" inputmode="search" />
    <div class="groups" role="group" aria-label="Gruppo muscolare">
      <Chip label="Tutti" count={exerciseCatalog.length} selected={group === null} onclick={() => (group = null)} />
      {#each groups as item (item)}
        <Chip
          label={item}
          count={counts.get(item)}
          selected={group === item}
          onclick={() => (group = group === item ? null : item)}
        />
      {/each}
    </div>
  </div>

  {#if results.length === 0}
    <EmptyState icon="magnifying-glass" title="Nessun esercizio trovato" level={2}>
      {group === null ? "Prova con un'altra parola." : "Prova con un'altra parola, oppure scegli «Tutti»."}
    </EmptyState>
  {:else}
    <section aria-label="Esercizi">
      <ul class="results">
        {#each results as exercise (exercise.id)}
          <li>
            <button type="button" class="result" onclick={() => showDetail(exercise.id)}>
              <ExerciseImages {exercise} variant="thumb" />
              <span class="text">
                <span class="name">{exercise.name}</span>
                <span class="meta">
                  {exercise.primaryMuscle}{partSeparator}<span class="nowrap">{measureLabels[exercise.measure]}</span>
                </span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
      <p class="footer">
        {results.length === 1 ? "1 esercizio" : `${results.length} esercizi`}. Tocca un esercizio per immagini, tecnica ed
        errori comuni.
      </p>
    </section>
  {/if}
</div>

<ExerciseDetailSheet bind:open={detailOpen} exerciseId={detailId} />

<style>
  .filters {
    position: sticky;
    top: calc(var(--header-height) + env(safe-area-inset-top));
    z-index: 10;
    display: grid;
    gap: var(--space-3);
    margin: 0 calc(-1 * var(--page-padding));
    padding: var(--space-2) var(--page-padding) var(--space-3);
    background: var(--bg);
  }

  .groups {
    display: flex;
    gap: var(--space-2);
    margin: 0 calc(-1 * var(--page-padding));
    padding: var(--space-1) var(--page-padding);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .groups::-webkit-scrollbar {
    display: none;
  }

  .results {
    display: grid;
    overflow: hidden;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .results li + li .result::before {
    position: absolute;
    top: 0;
    right: 0;
    left: calc(var(--space-4) + 48px + var(--space-3));
    height: 1px;
    background: var(--separator);
    content: "";
  }

  .result {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 68px;
    padding: var(--space-2) var(--space-4);
    color: var(--text);
    text-align: left;
  }

  .result:active {
    background: var(--fill);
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

  .nowrap {
    white-space: nowrap;
  }

  .footer {
    padding: var(--space-2) var(--space-4) 0;
    color: var(--text-2);
    font-size: 13px;
    line-height: 1.4;
  }
</style>
