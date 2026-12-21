<script lang="ts">
  import { tick } from "svelte";
  import { getExercise, isBodyweight } from "../../lib/domain/catalog";
  import { limits, type SessionExercise } from "../../lib/domain/types";
  import type { SetValues } from "../../lib/domain/workout";
  import Button from "../../lib/ui/Button.svelte";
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

  // La distanza è facoltativa: un passo sotto lo zero vuol dire "non indicata" (—).
  const formatOptional = (value: number, decimals: number) => (value < 0 ? "—" : formatNumber(value, decimals));
  const distanceStep = 0.1;

  /** RIR con un tocco: l'ultimo pulsante vale "4 o più" (§6.6). */
  const rirChoices = [0, 1, 2, 3, 4] as const;
  const rirTop = rirChoices.at(-1) as number;

  // A corpo libero il carico resta chiuso finché vale 0: si apre con «Zavorra» (§6.6).
  const bodyweight = $derived.by(() => {
    const catalog = getExercise(exercise.exerciseId);
    return catalog ? isBodyweight(catalog) : false;
  });
  // Vale solo per questa serie: passando a un altro esercizio lo stesso editor può restare.
  const loadKey = $derived(`${exercise.id}/${setIndex}`);
  let openedLoad = $state<string | null>(null);
  const loadOpen = $derived(openedLoad === loadKey);
  let loadField = $state<HTMLElement>();

  async function openLoad(): Promise<void> {
    openedLoad = loadKey;
    await tick();
    // Il fuoco va sul "+" del carico, al posto del pulsante che è sparito.
    loadField?.querySelectorAll<HTMLButtonElement>("button").item(1)?.focus();
  }
</script>

{#snippet field(label: string)}
  <span class="label" aria-hidden="true">{label}</span>
{/snippet}

{#snippet load(weightKg: number, label: string)}
  {#if !bodyweight || weightKg > 0 || loadOpen}
    <div class="field" bind:this={loadField}>
      {@render field("Carico")}
      <Stepper
        {label}
        value={weightKg}
        min={limits.weightKg.min}
        max={limits.weightKg.max}
        decimals={2}
        unit="kg"
        onchange={(value) => onchange({ weightKg: value })}
      />
    </div>
  {:else}
    <div class="field">
      {@render field("Carico")}
      <div class="bodyweight">
        <span>Corpo libero</span>
        <Button variant="secondary" size="sm" icon="plus" aria-label="Aggiungi una zavorra" onclick={() => void openLoad()}>
          Zavorra
        </Button>
      </div>
    </div>
  {/if}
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
      {@render load(set.weightKg, "Carico in chili")}
      {#if showRir}
        {@const rir = set.rir}
        <div class="field">
          <span class="label" aria-hidden="true">RIR<small>in riserva</small></span>
          <div class="choices" role="group" aria-label="RIR, ripetizioni in riserva (facoltativo)">
            {#each rirChoices as choice (choice)}
              {@const top = choice === rirTop}
              {@const pressed = rir !== null && (top ? rir >= choice : rir === choice)}
              <button
                type="button"
                class="choice num"
                aria-pressed={pressed}
                aria-label={top ? `${choice} o più` : String(choice)}
                onclick={() => onchange({ rir: pressed ? null : choice })}
              >
                {top ? `${choice}+` : choice}
              </button>
            {/each}
          </div>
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
      {@render load(set.weightKg, "Carico in chili (facoltativo)")}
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
    display: grid;
    color: var(--text-2);
    font-size: 15px;
    font-weight: 600;
  }

  .label small {
    font-size: 12px;
    font-weight: 500;
  }

  /* Riga bassa al posto dello stepper: a corpo libero il carico di solito non serve. */
  .bodyweight {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-height: var(--touch);
    padding-left: var(--space-3);
    color: var(--text);
    font-size: 16px;
    font-weight: 600;
  }

  /* Stessa forma dello stepper: un fondo con i pulsanti dentro, alto uguale. */
  .choices {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 2px;
    padding: var(--space-1);
    border-radius: var(--radius-lg);
    background: var(--fill);
  }

  .choice {
    height: 48px;
    border-radius: var(--radius-md);
    color: var(--text-2);
    font-size: 20px;
    font-weight: 700;
    transition:
      background-color var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out);
  }

  .choice:active {
    transform: scale(0.92);
  }

  .choice[aria-pressed="true"] {
    background: var(--accent);
    color: var(--on-accent);
  }
</style>
