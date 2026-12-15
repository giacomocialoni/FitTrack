<script lang="ts">
  import { nearestIndex, rangeTicks, scaleLinear, type TimePoint } from "./charts";
  import { formatNumber } from "./format";

  interface Props {
    /** Punti in ordine di tempo. Si disegnano solo quelli registrati: nessun valore inventato. */
    points: readonly TimePoint[];
    /** Cosa mostra il grafico: lo legge VoiceOver. */
    label: string;
    /** Inizio e fine del periodo: l'asse del tempo copre tutto il periodo, anche senza dati. */
    from?: number;
    to?: number;
    height?: number;
    formatValue?: (value: number) => string;
    formatDate?: (time: number) => string;
  }

  let {
    points,
    label,
    from,
    to,
    height = 168,
    formatValue = (value: number) => formatNumber(value),
    formatDate,
  }: Props = $props();

  const dayMonth = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" });
  const dayMonthYear = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric" });

  const gutter = 44;
  const padding = { top: 10, right: 8, bottom: 10 };

  let width = $state(0);
  let active = $state<number | null>(null);
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const values = $derived(points.map((point) => point.value));
  const ticks = $derived(values.length > 0 ? rangeTicks(Math.min(...values), Math.max(...values)) : [0, 1]);
  const yDomain = $derived([ticks[0] ?? 0, ticks.at(-1) ?? 1] as const);
  const xDomain = $derived.by((): readonly [number, number] => {
    const start = from ?? points[0]?.t ?? 0;
    const end = to ?? points.at(-1)?.t ?? start;
    return end > start ? [start, end] : [start - 43_200_000, start + 43_200_000];
  });

  // Se il periodo attraversa due anni, le date dicono anche l'anno: "15 dic 2025".
  const spansYears = $derived(new Date(xDomain[0]).getFullYear() !== new Date(xDomain[1]).getFullYear());
  const dateText = $derived(formatDate ?? ((time: number) => (spansYears ? dayMonthYear : dayMonth).format(time)));

  const x = (time: number) => scaleLinear(time, xDomain, [gutter, width - padding.right]);
  const y = (value: number) => scaleLinear(value, yDomain, [height - padding.bottom, padding.top]);

  const xs = $derived(points.map((point) => x(point.t)));
  const path = $derived(
    points
      .map((point, index) => `${index === 0 ? "M" : "L"}${(xs[index] ?? 0).toFixed(1)},${y(point.value).toFixed(1)}`)
      .join(""),
  );
  const showMarkers = $derived(points.length <= 24);
  const last = $derived(points.at(-1));
  /** In alto: il punto esplorato, altrimenti l'ultimo valore. */
  const readout = $derived(active === null ? last : points[active]);

  const summary = $derived.by(() => {
    const first = points[0];
    if (!first || !last) {
      return `${label}: nessun dato.`;
    }
    if (points.length === 1) {
      return `${label}: ${formatValue(first.value)} il ${dateText(first.t)}.`;
    }
    return `${label}: da ${formatValue(first.value)} il ${dateText(first.t)} a ${formatValue(last.value)} il ${dateText(last.t)}; minimo ${formatValue(Math.min(...values))}, massimo ${formatValue(Math.max(...values))}.`;
  });

  function pick(event: PointerEvent): void {
    if (xs.length === 0) {
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    active = nearestIndex(xs, event.clientX - rect.left);
  }

  function release(delay: number): void {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => (active = null), delay);
  }

  function handleKey(event: KeyboardEvent): void {
    if (points.length === 0) {
      return;
    }
    const lastIndex = points.length - 1;
    const moves: Record<string, number> = {
      ArrowLeft: Math.max(0, (active ?? lastIndex + 1) - 1),
      ArrowRight: Math.min(lastIndex, (active ?? -1) + 1),
      Home: 0,
      End: lastIndex,
    };
    if (event.key in moves) {
      event.preventDefault();
      clearTimeout(hideTimer);
      active = moves[event.key] ?? null;
    } else if (event.key === "Escape") {
      active = null;
    }
  }
</script>

<figure class="line-chart">
  <div class="readout" aria-hidden="true">
    {#if readout}
      <span class="readout-value num">{formatValue(readout.value)}</span>
      <span class="readout-label">{active === null ? `ultimo, ${dateText(readout.t)}` : dateText(readout.t)}</span>
    {/if}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (si esplora col dito, il mouse o le frecce; VoiceOver ha riassunto e tabella) -->
  <div
    class="frame"
    style:height="{height}px"
    bind:clientWidth={width}
    role="img"
    aria-label={summary}
    tabindex="0"
    onpointerdown={(event) => {
      clearTimeout(hideTimer);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      pick(event);
    }}
    onpointermove={(event) => {
      if (event.pointerType === "mouse" || event.buttons > 0) {
        clearTimeout(hideTimer);
        pick(event);
      }
    }}
    onpointerup={(event) => {
      if (event.pointerType !== "mouse") release(1500);
    }}
    onpointercancel={() => release(0)}
    onpointerleave={(event) => {
      if (event.pointerType === "mouse") release(0);
    }}
    onkeydown={handleKey}
    onblur={() => (active = null)}
  >
    {#if width > 0}
      <svg {width} {height} viewBox="0 0 {width} {height}" aria-hidden="true">
        {#each ticks as tick (tick)}
          <line class="gridline" x1={gutter} x2={width - padding.right} y1={y(tick)} y2={y(tick)} />
          <text class="tick" x={gutter - 8} y={y(tick)} dy="0.35em" text-anchor="end">{formatValue(tick)}</text>
        {/each}
        {#if active !== null}
          <line class="crosshair" x1={xs[active]} x2={xs[active]} y1={padding.top} y2={height - padding.bottom} />
        {/if}
        {#if points.length > 1}
          <path class="line" d={path} />
        {/if}
        {#if showMarkers || points.length === 1}
          {#each points as point, index (index)}
            <circle class="marker" cx={xs[index]} cy={y(point.value)} r="4" />
          {/each}
        {:else if last}
          <circle class="marker" cx={xs.at(-1)} cy={y(last.value)} r="4" />
        {/if}
        {#if active !== null && readout}
          <circle class="marker active" cx={xs[active]} cy={y(readout.value)} r="5.5" />
        {/if}
      </svg>
    {/if}
  </div>
  <div class="axis" aria-hidden="true">
    <span>{dateText(xDomain[0])}</span>
    <span>{dateText(xDomain[1])}</span>
  </div>
  <table class="visually-hidden">
    <caption>{label}</caption>
    <thead>
      <tr><th scope="col">Data</th><th scope="col">Valore</th></tr>
    </thead>
    <tbody>
      {#each points as point, index (index)}
        <tr><td>{dateText(point.t)}</td><td>{formatValue(point.value)}</td></tr>
      {/each}
    </tbody>
  </table>
</figure>

<style>
  .line-chart {
    display: grid;
    gap: var(--space-2);
  }

  .readout {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    min-height: 26px;
  }

  .readout-value {
    font-size: 20px;
    font-weight: 750;
  }

  .readout-label {
    overflow: hidden;
    color: var(--text-2);
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .frame {
    position: relative;
    border-radius: var(--radius-sm);
    touch-action: pan-y;
    -webkit-user-select: none;
    user-select: none;
  }

  svg {
    overflow: visible;
  }

  .gridline {
    stroke: var(--separator);
    stroke-width: 1;
  }

  .tick {
    fill: var(--text-2);
    font-family: var(--font-numeric);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .marker {
    fill: var(--accent);
    stroke: var(--card);
    stroke-width: 2;
  }

  .crosshair {
    stroke: var(--text-2);
    stroke-width: 1;
  }

  .axis {
    display: flex;
    justify-content: space-between;
    padding-left: 44px;
    color: var(--text-2);
    font-size: 11px;
  }
</style>
