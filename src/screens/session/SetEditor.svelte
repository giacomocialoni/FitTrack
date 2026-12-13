<script lang="ts">
  import { limits, type SessionExercise } from "../../lib/domain/types";
  import type { SetValues } from "../../lib/domain/workout";
  import { formatClock, formatNumber, parseClock } from "../../lib/ui/format";
  import Stepper from "../../lib/ui/Stepper.svelte";

  interface Props {
    exercise: SessionExercise;
    setIndex: number;
    /** RIR, facoltativo (ripetizioni). */
    showRir?: boolean;
    /** Distanza, facoltativa (cardio): si inserisce a fine serie. */
    showDistance?: boolean;
    /** Durata ferma mentre il timer della serie la misura. */
    durationLocked?: boolean;
    onchange: (values: SetValues) => void;
  }

  let { exercise, setIndex, showRir = false, showDistance = false, durationLocked = false, onchange }: Props = $props();

  // RIR e distanza sono facoltativi: un passo sotto lo zero vuol dire "non indicato" (—).
  const formatOptional = (value: number, decimals: number) => (value < 0 ? "—" : formatNumber(value, decimals));
  const distanceStep = 0.1;
</script>

{#snippet field(label: string)}
  <span class="label" aria-hidden="true">{label}</span>
{/snippet}

<div class="fields">
  {#if exercise.measure === "reps"}
    {@const set = exercise.sets[setIndex]}
    {#if set}
      <div class="field">
        {@render field("Ripetizioni")}
        <Stepper
          label="Ripetizioni"
          value={set.reps}
          min={limits.reps.min}
          max={limits.reps.max}
          onchange={(reps) => onchange({ reps })}
        />
      </div>
      <div class="field">
        {@render field("Carico")}
        <Stepper
          label="Carico in chili"
          value={set.weightKg}
          min={limits.weightKg.min}
          max={limits.weightKg.max}
          decimals={2}
          unit="kg"
          onchange={(weightKg) => onchange({ weightKg })}
        />
      </div>
      {#if showRir}
        <div class="field">
          {@render field("RIR")}
          <Stepper
            label="RIR, ripetizioni in riserva (facoltativo)"
            value={set.rir ?? -1}
            min={-1}
            max={limits.rir.max}
            format={(value) => formatOptional(value, 0)}
            onchange={(value) => onchange({ rir: value < 0 ? null : value })}
          />
        </div>
      {/if}
    {/if}
  {:else if exercise.measure === "time"}
    {@const set = exercise.sets[setIndex]}
    {#if set}
      <div class="field">
        {@render field("Durata")}
        <Stepper
          label="Durata"
          value={set.durationSeconds}
          min={limits.setDuration.time.min}
          max={limits.setDuration.time.max}
          step={5}
          format={formatClock}
          parse={parseClock}
          disabled={durationLocked}
          onchange={(durationSeconds) => onchange({ durationSeconds })}
        />
      </div>
      <div class="field">
        {@render field("Carico")}
        <Stepper
          label="Carico in chili (facoltativo)"
          value={set.weightKg}
          min={limits.weightKg.min}
          max={limits.weightKg.max}
          decimals={2}
          unit="kg"
          onchange={(weightKg) => onchange({ weightKg })}
        />
      </div>
    {/if}
  {:else}
    {@const set = exercise.sets[setIndex]}
    {#if set}
      <div class="field">
        {@render field("Durata")}
        <Stepper
          label="Durata"
          value={set.durationSeconds}
          min={limits.setDuration.cardio.min}
          max={limits.setDuration.cardio.max}
          step={60}
          format={formatClock}
          parse={parseClock}
          disabled={durationLocked}
          onchange={(durationSeconds) => onchange({ durationSeconds })}
        />
      </div>
      {#if showDistance}
        <div class="field">
          {@render field("Distanza")}
          <Stepper
            label="Distanza in chilometri (facoltativa)"
            value={set.distanceKm ?? -distanceStep}
            min={-distanceStep}
            max={limits.distanceKm.max}
            step={distanceStep}
            decimals={2}
            unit={set.distanceKm === null ? undefined : "km"}
            format={(value) => formatOptional(value, 2)}
            onchange={(value) => onchange({ distanceKm: value < 0 ? null : value })}
          />
        </div>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .fields {
    display: grid;
    gap: var(--space-2);
  }

  /* Etichetta a sinistra: lo stepper ha tutta la larghezza che resta, anche per "142,5 kg". */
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
</style>
