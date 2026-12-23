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
    /**
     * rows: un valore per riga con la sua etichetta, nei fogli;
     * panel: carico e ripetizioni (o durata) affiancati, con numeri grandi, nel pannello
     * dell'allenamento. L'ordine è lo stesso: prima il carico, come in "40 kg × 8".
     */
    layout?: "rows" | "panel";
    /** Distanza, facoltativa (cardio): si inserisce a fine serie. */
    showDistance?: boolean;
    /** Durata ferma mentre il timer della serie la misura. */
    durationLocked?: boolean;
    onchange: (values: SetValues) => void;
  }

  let { exercise, setIndex, layout = "rows", showDistance = false, durationLocked = false, onchange }: Props = $props();

  const panel = $derived(layout === "panel");
  const stepper = $derived(panel ? "stacked" : "inline");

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
  {#if !panel}<span class="label" aria-hidden="true">{label}</span>{/if}
{/snippet}

{#snippet reps(value: number)}
  <div class="field">
    {@render field("Ripetizioni")}
    <Stepper
      label="Ripetizioni"
      layout={stepper}
      {value}
      min={limits.reps.min}
      max={limits.reps.max}
      unit={panel ? "rip" : undefined}
      onchange={(next) => onchange({ reps: next })}
    />
  </div>
{/snippet}

{#snippet load(weightKg: number, label: string)}
  {#if !bodyweight || weightKg > 0 || loadOpen}
    <div class="field" bind:this={loadField}>
      {@render field("Carico")}
      <Stepper
        {label}
        layout={stepper}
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
        <Button
          variant="secondary"
          size={panel ? "md" : "sm"}
          full={panel}
          icon="plus"
          aria-label="Aggiungi una zavorra"
          onclick={() => void openLoad()}
        >
          Zavorra
        </Button>
      </div>
    </div>
  {/if}
{/snippet}

{#snippet duration(seconds: number, step: number, range: { min: number; max: number })}
  <div class="field">
    {@render field("Durata")}
    <Stepper
      label="Durata"
      layout={stepper}
      value={seconds}
      min={range.min}
      max={range.max}
      {step}
      format={formatClock}
      parse={parseClock}
      disabled={durationLocked}
      onchange={(durationSeconds) => onchange({ durationSeconds })}
    />
  </div>
{/snippet}

{#snippet rirField(rir: number | null)}
  <div class="field rir">
    <span class="label" aria-hidden="true">RIR{#if !panel}<small>in riserva</small>{/if}</span>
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
{/snippet}

<div class="fields {layout}">
  {#if exercise.measure === "reps"}
    {@const set = exercise.sets[setIndex]}
    {#if set}
      <div class="main">
        {@render load(set.weightKg, "Carico in chili")}
        {@render reps(set.reps)}
      </div>
      {@render rirField(set.rir)}
    {/if}
  {:else if exercise.measure === "time"}
    {@const set = exercise.sets[setIndex]}
    {#if set}
      <div class="main">
        {@render load(set.weightKg, "Carico in chili (facoltativo)")}
        {@render duration(set.durationSeconds, 5, limits.setDuration.time)}
      </div>
    {/if}
  {:else}
    {@const set = exercise.sets[setIndex]}
    {#if set}
      {@render duration(set.durationSeconds, 60, limits.setDuration.cardio)}
      {#if showDistance}
        <div class="field">
          {@render field("Distanza")}
          <Stepper
            label="Distanza in chilometri (facoltativa)"
            layout={stepper}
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

  .rows .main {
    display: contents;
  }

  /* Etichetta a sinistra: lo stepper ha tutta la larghezza che resta, anche per "142,5 kg". */
  .rows .field {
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

  /* --- Nel pannello dell'allenamento --- */

  .panel {
    gap: var(--space-3);
  }

  .panel .main {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }

  .panel .rir {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
  }

  .panel .choices {
    gap: 6px;
    padding: 0;
    border-radius: 0;
    background: none;
  }

  .panel .choice {
    height: var(--touch);
    background: var(--fill);
    font-size: 18px;
  }

  .panel .choice[aria-pressed="true"] {
    background: var(--accent);
  }

  /* Alto come lo stepper accanto: testo al posto del numero, pulsante al posto di − e +. */
  .panel .bodyweight {
    display: grid;
    grid-template-rows: 48px 48px;
    justify-content: stretch;
    gap: var(--space-2);
    padding: 0;
    color: var(--text-2);
    font-size: 17px;
    text-align: center;
  }

  .panel .bodyweight :global(.button) {
    height: 48px;
  }
</style>
