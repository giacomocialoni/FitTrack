<script lang="ts">
  import { type BarDatum, zeroBasedTicks } from "./charts";
  import { formatNumber } from "./format";
  import { whenSeen } from "./motion.svelte";

  interface Props {
    bars: readonly BarDatum[];
    /** Cosa mostra il grafico: lo legge VoiceOver. */
    label: string;
    /** Linea di riferimento, per esempio l'obiettivo settimanale. */
    target?: number;
    targetLabel?: string;
    /** Altezza dell'area delle colonne, in pixel. */
    height?: number;
    formatValue?: (value: number) => string;
    /** Passo minimo delle tacche: 1 per i conteggi. */
    minStep?: number;
  }

  let {
    bars,
    label,
    target,
    targetLabel,
    height = 140,
    formatValue = (value: number) => formatNumber(value),
    minStep = 1,
  }: Props = $props();

  const ticks = $derived(zeroBasedTicks(Math.max(target ?? 0, ...bars.map((bar) => bar.value)), 3, minStep));
  const top = $derived(ticks.at(-1) ?? 1);
  const percent = (value: number) => `${(Math.max(0, value) / top) * 100}%`;

  let active = $state<number | null>(null);
  /** Le colonne crescono da zero quando il grafico arriva sullo schermo. */
  let seen = $state(false);
  let root = $state<HTMLElement>();
  const shown = $derived(active === null ? null : bars[active]);
</script>

<svelte:window
  onpointerdown={(event) => {
    if (active !== null && !root?.contains(event.target as Node)) {
      active = null;
    }
  }}
/>

<figure class="bar-chart" bind:this={root} {@attach whenSeen(() => (seen = true))}>
  <figcaption class="visually-hidden">
    {label}{target !== undefined ? `. ${targetLabel ?? formatValue(target)}` : ""}
  </figcaption>
  <div class="readout" aria-hidden="true">
    <span class="readout-main">
      {#if shown}
        <span class="readout-value num">{formatValue(shown.value)}</span>
        <span class="readout-label">{shown.label}</span>
      {/if}
    </span>
    {#if target !== undefined}
      <span class="key"><span class="key-line"></span>{targetLabel ?? formatValue(target)}</span>
    {/if}
  </div>
  <div class="area" style:height="{height}px">
    <div class="grid" aria-hidden="true">
      {#each ticks as tick (tick)}
        <div class="gridline" style:bottom={percent(tick)}>
          <span class="tick num">{formatValue(tick)}</span>
        </div>
      {/each}
      {#if target !== undefined}
        <div class="target" style:bottom={percent(target)}></div>
      {/if}
    </div>
    <div class="columns">
      {#each bars as bar, index (bar.key)}
        <button
          type="button"
          class="column"
          class:active={active === index}
          style:--order={index}
          aria-label="{bar.label}: {formatValue(bar.value)}"
          onpointerenter={(event) => {
            if (event.pointerType === "mouse") active = index;
          }}
          onpointerleave={(event) => {
            if (event.pointerType === "mouse") active = null;
          }}
          onfocus={() => (active = index)}
          onblur={() => (active = null)}
          onclick={() => (active = index)}
        >
          {#if bar.value > 0}
            <span class="bar" class:highlight={bar.highlight} style:height={percent(seen ? bar.value : 0)}></span>
          {/if}
          {#if bar.highlight && active === null}
            <span class="value-label num" style:bottom={percent(seen ? bar.value : 0)} aria-hidden="true">
              {formatValue(bar.value)}
            </span>
          {/if}
        </button>
      {/each}
    </div>
  </div>
  <div class="axis" aria-hidden="true">
    {#each bars as bar (bar.key)}
      <span class="axis-label" class:current={bar.highlight}>{bar.axisLabel ?? ""}</span>
    {/each}
  </div>
</figure>

<style>
  .bar-chart {
    --gutter: 28px;
    display: grid;
    gap: var(--space-2);
  }

  .readout {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 22px;
    padding-left: var(--gutter);
    font-size: 14px;
  }

  .readout-main {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    min-width: 0;
  }

  .key {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    color: var(--text-2);
    font-size: 12px;
    font-weight: 600;
  }

  .key-line {
    width: 16px;
    border-top: 1.5px dashed var(--text-2);
  }

  .readout-value {
    font-weight: 700;
  }

  .readout-label {
    overflow: hidden;
    color: var(--text-2);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .area {
    position: relative;
  }

  .grid {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .gridline,
  .target {
    position: absolute;
    right: 0;
    left: var(--gutter);
    height: 0;
    border-top: 1px solid var(--separator);
  }

  .tick {
    position: absolute;
    right: calc(100% + 6px);
    bottom: -7px;
    color: var(--text-2);
    font-size: 11px;
    line-height: 14px;
  }

  .target {
    z-index: 1;
    border-top: 1.5px dashed var(--text-2);
  }

  .columns {
    position: absolute;
    inset: 0 0 0 var(--gutter);
    display: flex;
  }

  .column {
    /* Una dopo l'altra, ma fitte: con dodici colonne l'onda resta breve. */
    --grow: var(--duration-draw) var(--ease-draw) calc(var(--order) * var(--stagger) / 3);

    position: relative;
    display: flex;
    flex: 1;
    align-items: flex-end;
    justify-content: center;
    min-width: 0;
    border-radius: 6px 6px 0 0;
  }

  .column.active {
    background: var(--fill);
  }

  .column:focus-visible {
    outline-offset: -2px;
  }

  .bar {
    width: min(24px, 60%);
    border-radius: 4px 4px 0 0;
    background: var(--chart-muted);
    transition: height var(--grow);
  }

  .bar.highlight {
    background: var(--accent);
  }

  .value-label {
    position: absolute;
    margin-bottom: 4px;
    font-size: 13px;
    font-weight: 700;
    line-height: 1;
    /* Sale insieme alla sua colonna. */
    transition: bottom var(--grow);
  }

  .axis {
    display: flex;
    padding-left: var(--gutter);
  }

  .axis-label {
    flex: 1;
    min-width: 0;
    overflow: visible;
    color: var(--text-2);
    font-size: 11px;
    text-align: center;
    white-space: nowrap;
  }

  .axis-label.current {
    color: var(--text);
    font-weight: 700;
  }
</style>
