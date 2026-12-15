<script lang="ts">
  import { setRestDay, weekOrder } from "../../lib/domain/rest-days";
  import Icon from "../../lib/ui/Icon.svelte";

  interface Props {
    /** Numeri di Date.getDay(): 0 = domenica. */
    days: readonly number[];
    onchange: (days: number[]) => void;
  }

  let { days, onchange }: Props = $props();

  const initials = ["D", "L", "M", "M", "G", "V", "S"];
  const names = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
</script>

<div class="days" role="group" aria-label="Giorni di riposo">
  {#each weekOrder as day (day)}
    {@const rest = days.includes(day)}
    <button
      type="button"
      class="day"
      class:rest
      aria-pressed={rest}
      aria-label={names[day]}
      onclick={() => onchange(setRestDay(days, day, !rest))}
    >
      {#if rest}<Icon name="moon" size={16} />{:else}{initials[day]}{/if}
    </button>
  {/each}
</div>

<style>
  .days {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 6px;
  }

  /*
   * Cerchi larghi quanto la colonna: su un telefono stretto restano sopra i 36 px.
   * L'area di tocco copre anche metà dello spazio tra i cerchi, quindi tutta la riga.
   */
  .day {
    position: relative;
    display: inline-grid;
    place-items: center;
    width: 100%;
    max-width: var(--touch);
    aspect-ratio: 1;
    justify-self: center;
    border-radius: var(--radius-full);
    background: var(--fill);
    color: var(--text);
    font-size: 16px;
    font-weight: 700;
  }

  .day::after {
    position: absolute;
    inset: -4px -3px;
    content: "";
  }

  .day.rest {
    background: var(--accent);
    color: var(--on-accent);
  }
</style>
