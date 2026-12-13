<script lang="ts">
  import { getExercise } from "../../lib/domain/catalog";
  import type { PlanExerciseChanges } from "../../lib/domain/plan-editor";
  import { limits, type PlanExercise } from "../../lib/domain/types";
  import Button from "../../lib/ui/Button.svelte";
  import { measureLabels } from "../../lib/ui/describe";
  import { formatClock, parseClock } from "../../lib/ui/format";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import Stepper from "../../lib/ui/Stepper.svelte";

  interface Props {
    open: boolean;
    entry: PlanExercise | null;
    /** Posizione nella scheda, da 0. */
    index: number;
    count: number;
    onchange: (changes: PlanExerciseChanges) => void;
    onmove: (toIndex: number) => void;
    ondetail: () => void;
    onremove: () => void;
    onclose?: () => void;
  }

  let { open = $bindable(false), entry, index, count, onchange, onmove, ondetail, onremove, onclose }: Props = $props();

  // Tolto l'esercizio, il foglio si chiude ancora con i suoi valori, invece di svuotarsi a metà animazione.
  let lastEntry: PlanExercise | null = null;
  const shown = $derived.by(() => {
    if (entry) {
      lastEntry = entry;
    }
    return entry ?? lastEntry;
  });
  const exercise = $derived(shown ? getExercise(shown.exerciseId) : undefined);
  const description = $derived(
    exercise ? `${exercise.group} · ${measureLabels[exercise.measure]} · ${index + 1}° di ${count}` : undefined,
  );
</script>

{#snippet field(label: string)}
  <span class="label" aria-hidden="true">{label}</span>
{/snippet}

<Sheet bind:open title={exercise?.name ?? "Esercizio"} {description} {onclose}>
  {#if shown}
    {@const entry = shown}
    <div class="fields">
      <div class="field">
        {@render field("Serie")}
        <Stepper
          label="Numero di serie"
          value={entry.sets}
          min={limits.sets.min}
          max={limits.sets.max}
          onchange={(sets) => onchange({ sets })}
        />
      </div>
      {#if entry.measure === "reps"}
        <div class="field">
          {@render field("Ripetizioni")}
          <Stepper
            label="Ripetizioni per serie"
            value={entry.reps}
            min={limits.reps.min}
            max={limits.reps.max}
            onchange={(reps) => onchange({ reps })}
          />
        </div>
      {:else}
        {@const range = limits.planDuration[entry.measure]}
        <div class="field">
          {@render field("Durata")}
          <Stepper
            label={entry.measure === "time" ? "Durata di ogni serie, minuti e secondi" : "Durata, ore minuti e secondi"}
            value={entry.durationSeconds}
            min={range.min}
            max={range.max}
            step={entry.measure === "time" ? 5 : 60}
            format={formatClock}
            parse={parseClock}
            onchange={(durationSeconds) => onchange({ durationSeconds })}
          />
        </div>
      {/if}
      {#if entry.measure !== "cardio"}
        <div class="field">
          {@render field("Carico")}
          <Stepper
            label={entry.measure === "reps" ? "Carico in chili" : "Carico in chili (facoltativo)"}
            value={entry.weightKg}
            min={limits.weightKg.min}
            max={limits.weightKg.max}
            decimals={2}
            unit="kg"
            onchange={(weightKg) => onchange({ weightKg })}
          />
        </div>
      {/if}
      <div class="field">
        {@render field("Recupero")}
        <Stepper
          label="Recupero dopo ogni serie, minuti e secondi"
          value={entry.restSeconds}
          min={limits.restSeconds.min}
          max={limits.restSeconds.max}
          step={15}
          format={formatClock}
          parse={parseClock}
          onchange={(restSeconds) => onchange({ restSeconds })}
        />
      </div>
    </div>

    <div class="move">
      <Button variant="secondary" icon="arrow-up" disabled={index === 0} onclick={() => onmove(index - 1)}>
        Sposta su
      </Button>
      <Button variant="secondary" icon="arrow-down" disabled={index >= count - 1} onclick={() => onmove(index + 1)}>
        Sposta giù
      </Button>
    </div>

    <List>
      <ListRow icon="info" title="Immagini e tecnica" chevron onclick={ondetail} />
      <ListRow icon="trash" title="Togli dalla scheda" destructive onclick={onremove} />
    </List>
  {/if}
  {#snippet actions()}
    <Button size="lg" full onclick={() => (open = false)}>Fatto</Button>
  {/snippet}
</Sheet>

<style>
  .fields {
    display: grid;
    gap: var(--space-2);
  }

  /* Etichetta a sinistra, come nell'allenamento: lo stepper ha tutta la larghezza che resta. */
  .field {
    display: grid;
    grid-template-columns: 5.75rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2);
  }

  .label {
    color: var(--text-2);
    font-size: 15px;
    font-weight: 600;
  }

  .move {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    margin: var(--space-5) 0 var(--space-4);
  }
</style>
