<script lang="ts">
  import {
    type ChartBand,
    curveValueAt,
    describeSeries,
    drawnAt,
    nearestIndex,
    rangeTicks,
    scaleLinear,
    smoothPath,
  } from "./charts";
  import { formatNumber } from "./format";

  interface Props {
    /** Le misure, una fascia ciascuna, una sotto l'altra, con le stesse date. */
    bands: readonly ChartBand[];
    /** Cosa mostra il grafico: lo legge VoiceOver. */
    label: string;
    /** Inizio e fine del periodo: l'asse del tempo copre tutto il periodo, anche senza dati. */
    from?: number;
    to?: number;
    /** Altezza della fascia quando è sola; con più fasce ognuna è più bassa. */
    height?: number;
    /** Tra i valori delle fasce, nella lettura in alto: "60 kg × 8 rip.". */
    separator?: string;
    formatDate?: (time: number) => string;
    /**
     * Quando cambia, per esempio con un altro periodo, la linea si ridisegna da sinistra. Non lo si
     * ricava dai dati: con l'orologio la linea si sposta di poco ogni mezzo minuto.
     */
    replay?: string | number;
  }

  let { bands, label, from, to, height = 168, separator = " · ", formatDate, replay }: Props = $props();

  const dayMonth = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" });
  const dayMonthYear = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric" });
  const plainNumber = (value: number) => formatNumber(value, 2);

  /** Margine sopra e sotto la scala, perché i pallini restino nella fascia. */
  const inset = 8;
  const bandGap = 14;
  const axisHeight = 22;
  /** Larghezza di un carattere delle tacche (11 px, cifre tabulari): misura la colonna dei valori. */
  const charWidth = 6.6;

  let width = $state(0);
  let active = $state<number | null>(null);
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  const stacked = $derived(bands.length > 1);
  const titleHeight = $derived(stacked ? 20 : 0);
  const bandHeight = $derived(stacked ? 100 : height);
  const totalHeight = $derived(
    bands.length * (titleHeight + bandHeight) + Math.max(0, bands.length - 1) * bandGap + axisHeight,
  );

  /** Gli istanti con almeno un valore, in ordine: si esplorano col dito, col mouse o con le frecce. */
  const times = $derived(
    [...new Set(bands.flatMap((band) => band.points.map((point) => point.t)))].sort((first, second) => first - second),
  );
  const current = $derived(active !== null && active < times.length ? active : null);

  const xDomain = $derived.by((): readonly [number, number] => {
    const start = from ?? times[0] ?? 0;
    const end = to ?? times.at(-1) ?? start;
    return end > start ? [start, end] : [start - 43_200_000, start + 43_200_000];
  });

  /** La scala di ogni fascia: copre i valori del periodo e quello della linea sul bordo sinistro. */
  const scales = $derived(
    bands.map((band) => {
      const entry =
        band.before && band.points.length > 0
          ? curveValueAt(
              [band.before, ...band.points].map((point) => ({ x: point.t, y: point.value })),
              xDomain[0],
            )
          : null;
      const values = [...band.points.map((point) => point.value), ...(entry === null ? [] : [entry])];
      const ticks =
        values.length > 0
          ? rangeTicks(Math.min(...values), Math.max(...values), { minSpan: band.minSpan, floor: band.floor })
          : [];
      return { ticks, labels: ticks.map(band.formatTick ?? plainNumber) };
    }),
  );

  // I valori della scala stanno in una colonna stretta a destra: il resto è tutto grafico.
  const labelWidth = $derived(
    Math.ceil(Math.max(2, ...scales.flatMap((scale) => scale.labels.map((text) => text.length))) * charWidth) + 6,
  );
  const plotRight = $derived(Math.max(0, width - labelWidth));

  // Se il periodo attraversa due anni, le date dicono anche l'anno: "15 dic 2025".
  const spansYears = $derived(new Date(xDomain[0]).getFullYear() !== new Date(xDomain[1]).getFullYear());
  const dateText = $derived(formatDate ?? ((time: number) => (spansYears ? dayMonthYear : dayMonth).format(time)));

  const x = (time: number) => scaleLinear(time, xDomain, [0, plotRight]);
  const xs = $derived(times.map(x));

  const layouts = $derived(
    bands.map((band, index) => {
      const top = index * (titleHeight + bandHeight + bandGap);
      const plotTop = top + titleHeight;
      const plotBottom = plotTop + bandHeight;
      const ticks = scales[index]?.ticks ?? [];
      const domain = [ticks[0] ?? 0, ticks.at(-1) ?? 1] as const;
      const y = (value: number) => scaleLinear(value, domain, [plotBottom - inset, plotTop + inset]);
      // La linea parte dal punto prima del periodo e si taglia sul bordo sinistro.
      const line = [...(band.before ? [band.before] : []), ...band.points].map((point) => ({ x: x(point.t), y: y(point.value) }));
      const start = Math.max(0, line[0]?.x ?? 0);
      const end = line.at(-1)?.x ?? start;
      return {
        top,
        plotTop,
        plotBottom,
        y,
        path: band.points.length > 0 ? smoothPath(line, 0) : "",
        dots: band.points.map((point) => ({ x: x(point.t), y: y(point.value), at: drawnAt(x(point.t), start, end) })),
        values: new Map(band.points.map((point) => [point.t, point.value])),
      };
    }),
  );

  const axisDates = $derived([
    { x: 0, anchor: "start", text: dateText(xDomain[0]) },
    { x: plotRight / 2, anchor: "middle", text: dateText((xDomain[0] + xDomain[1]) / 2) },
    { x: plotRight, anchor: "end", text: dateText(xDomain[1]) },
  ]);

  /** In alto: l'istante esplorato, altrimenti l'ultimo. */
  const readoutTime = $derived(current === null ? times.at(-1) : times[current]);
  const readoutText = $derived(
    readoutTime === undefined
      ? ""
      : bands
          .flatMap((band, index) => {
            const value = layouts[index]?.values.get(readoutTime);
            return value === undefined ? [] : [band.formatValue(value)];
          })
          .join(separator),
  );

  const summary = $derived.by(() => {
    const describe = (band: ChartBand) => describeSeries(band.points, band.before ?? null, band.formatValue, dateText);
    const only = bands[0];
    if (!stacked) {
      return only ? `${label}: ${describe(only)}.` : `${label}: nessun dato.`;
    }
    return `${label}. ${bands.map((band) => `${band.name}: ${describe(band)}`).join(". ")}.`;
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
    if (times.length === 0) {
      return;
    }
    const lastIndex = times.length - 1;
    const moves: Record<string, number> = {
      ArrowLeft: Math.max(0, (current ?? lastIndex + 1) - 1),
      ArrowRight: Math.min(lastIndex, (current ?? -1) + 1),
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
    {#if readoutTime !== undefined}
      <span class="readout-value num">{readoutText}</span>
      <span class="readout-label">{current === null ? `ultimo, ${dateText(readoutTime)}` : dateText(readoutTime)}</span>
    {/if}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (si esplora col dito, il mouse o le frecce; VoiceOver ha riassunto e tabella) -->
  <div
    class="frame"
    style:height="{totalHeight}px"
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
      <svg {width} height={totalHeight} viewBox="0 0 {width} {totalHeight}" aria-hidden="true">
        {#if current !== null && layouts.length > 0}
          <line
            class="crosshair"
            x1={xs[current]}
            x2={xs[current]}
            y1={layouts[0]?.plotTop}
            y2={layouts.at(-1)?.plotBottom}
          />
        {/if}
        {#each bands as band, index (index)}
          {@const layout = layouts[index]}
          {@const scale = scales[index]}
          {#if layout && scale}
            {#if stacked}
              <text class="band-name" x="0" y={layout.top + 13}>{band.name}</text>
            {/if}
            {#each scale.ticks as tick, tickIndex (tick)}
              <line class="gridline" x1="0" x2={plotRight} y1={layout.y(tick)} y2={layout.y(tick)} />
              <text class="tick" x={width} y={layout.y(tick)} dy="0.35em" text-anchor="end">{scale.labels[tickIndex]}</text>
            {/each}
            {#if band.points.length === 0}
              <text
                class="empty"
                x={plotRight / 2}
                y={(layout.plotTop + layout.plotBottom) / 2}
                dy="0.35em"
                text-anchor="middle">Nessun dato nel periodo</text
              >
            {/if}
            {#key replay}
              {#if layout.path}
                <path class="line" pathLength="1" d={layout.path} />
              {/if}
              <!-- Con tanti punti si segna solo l'ultimo. Ognuno compare quando la linea ci arriva. -->
              {#each layout.dots.length <= 24 ? layout.dots : layout.dots.slice(-1) as dot, dotIndex (dotIndex)}
                <circle class="marker point" cx={dot.x} cy={dot.y} r="4" style:--at={dot.at} />
              {/each}
            {/key}
          {/if}
        {/each}
        {#if current !== null && readoutTime !== undefined}
          {#each layouts as layout, index (index)}
            {@const value = layout.values.get(readoutTime)}
            {#if value !== undefined}
              <circle class="marker" cx={xs[current]} cy={layout.y(value)} r="5.5" />
            {/if}
          {/each}
        {/if}
        {#each axisDates as date, index (index)}
          <text class="axis-date" x={date.x} y={totalHeight - 5} text-anchor={date.anchor}>{date.text}</text>
        {/each}
      </svg>
    {/if}
  </div>
  <table class="visually-hidden">
    <caption>{label}</caption>
    <thead>
      <tr>
        <th scope="col">Data</th>
        {#each bands as band, index (index)}
          <th scope="col">{stacked ? band.name : "Valore"}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each times as time, index (index)}
        <tr>
          <td>{dateText(time)}</td>
          {#each bands as band, bandIndex (bandIndex)}
            {@const value = layouts[bandIndex]?.values.get(time)}
            <td>{value === undefined ? "—" : band.formatValue(value)}</td>
          {/each}
        </tr>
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
    flex-shrink: 0;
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

  .tick,
  .axis-date {
    fill: var(--text-2);
    font-family: var(--font-numeric);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .band-name {
    fill: var(--text-2);
    font-size: 12px;
    font-weight: 600;
  }

  .empty {
    fill: var(--text-2);
    font-size: 13px;
  }

  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    animation: draw var(--duration-draw) var(--ease-draw);
  }

  /* La linea è lunga 1 (pathLength): il tratto pieno scivola dentro da sinistra. */
  @keyframes draw {
    from {
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
    }

    to {
      stroke-dasharray: 1;
      stroke-dashoffset: 0;
    }
  }

  .marker {
    fill: var(--accent);
    stroke: var(--card);
    stroke-width: 2;
  }

  .point {
    transform-box: fill-box;
    transform-origin: center;
    animation: dot var(--duration-base) var(--ease-out) calc(var(--at) * var(--duration-draw)) backwards;
  }

  @keyframes dot {
    from {
      opacity: 0;
      transform: scale(0);
    }
  }

  .crosshair {
    stroke: var(--text-2);
    stroke-width: 1;
  }
</style>
