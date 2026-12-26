<script lang="ts">
  import type { RankDatum } from "./charts";
  import { formatNumber } from "./format";
  import { whenSeen } from "./motion.svelte";

  interface Props {
    /** Già in ordine, dal più alto. */
    items: readonly RankDatum[];
    /** Cosa mostra l'elenco: lo legge VoiceOver. */
    label: string;
    formatValue?: (value: number) => string;
  }

  let { items, label, formatValue = (value: number) => formatNumber(value) }: Props = $props();

  const max = $derived(Math.max(0, ...items.map((item) => item.value)));
  /** Le barre crescono da zero quando l'elenco arriva sullo schermo. */
  let seen = $state(false);
</script>

<ul class="rank" aria-label={label} {@attach whenSeen(() => (seen = true))}>
  {#each items as item, index (item.key)}
    <li class="row">
      <span class="name">{item.label}</span>
      <span class="value num">{formatValue(item.value)}</span>
      <span class="track" aria-hidden="true">
        {#if item.value > 0 && max > 0}
          <span class="bar" style:width="{seen ? (item.value / max) * 100 : 0}%" style:--order={index}></span>
        {/if}
      </span>
    </li>
  {/each}
</ul>

<style>
  .rank {
    display: grid;
    gap: var(--space-4);
  }

  .row {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: baseline;
    gap: 6px var(--space-3);
  }

  .name {
    overflow: hidden;
    font-size: 15px;
    font-weight: 550;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .value {
    color: var(--text-2);
    font-size: 15px;
    font-weight: 600;
  }

  .track {
    display: block;
    grid-column: 1 / -1;
    height: 8px;
  }

  .bar {
    display: block;
    height: 100%;
    min-width: 4px;
    border-radius: 0 4px 4px 0;
    background: var(--accent);
    transition: width var(--duration-draw) var(--ease-draw) calc(var(--order) * var(--stagger));
  }
</style>
