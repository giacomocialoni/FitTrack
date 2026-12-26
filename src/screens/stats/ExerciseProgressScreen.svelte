<script lang="ts">
  import {
    type ExerciseHistory,
    type ExerciseMetric,
    type ExercisePeriod,
    type ExerciseSessionEntry,
    exerciseHistories,
    exerciseMetrics,
    exerciseRecords,
    exerciseSeries,
    exerciseWindow,
  } from "../../lib/domain/progress";
  import { roundTo } from "../../lib/domain/sessions";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { router } from "../../lib/state/router.svelte";
  import { routePath, tabLabels } from "../../lib/state/routes";
  import { statsView } from "../../lib/state/stats-view.svelte";
  import { minuteClock } from "../../lib/state/today.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { type ChartBand, windowPoints } from "../../lib/ui/charts";
  import { formatKm } from "../../lib/ui/describe";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { formatDuration, formatKg, formatNumber, formatShortDate, joinParts, withArticle } from "../../lib/ui/format";
  import LineChart from "../../lib/ui/LineChart.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SegmentedControl from "../../lib/ui/SegmentedControl.svelte";

  interface Props {
    exerciseId: string;
  }

  let { exerciseId }: Props = $props();

  const pageSize = 10;
  const periods: { value: ExercisePeriod; label: string }[] = [
    { value: 90, label: "3 mesi" },
    { value: 365, label: "12 mesi" },
    { value: "all", label: "Tutto" },
  ];
  const periodNames: Record<ExercisePeriod, string> = {
    90: "negli ultimi 3 mesi",
    365: "negli ultimi 12 mesi",
    all: "finora",
  };

  const now = $derived(minuteClock.now);
  const history = $derived(exerciseHistories(app.data.sessions).find((item) => item.exerciseId === exerciseId));
  const back = $derived({ label: tabLabels[router.tab], onclick: () => router.back() });
  const period = $derived(statsView.exercisePeriod);
  let shown = $state(pageSize);

  /** Una fascia per misura, con le stesse date: carico e ripetizioni, oppure durata e distanza. */
  const chart = $derived.by(() => {
    if (!history) {
      return null;
    }
    const range = exerciseWindow(history, period, now);
    const metrics = exerciseMetrics(history);
    const bands = metrics.map((metric) => band(history, metric, range.from));
    return {
      bands,
      range,
      label: chartLabel(history, metrics),
      separator: history.measure === "reps" ? " × " : " · ",
      empty: bands.every((item) => item.points.length === 0),
    };
  });

  const recent = $derived(history ? [...history.entries].reverse() : []);

  /** Una misura dell'esercizio nel periodo, più l'ultimo valore prima: la linea entra da lì. */
  function band(item: ExerciseHistory, metric: ExerciseMetric, from: number): ChartBand {
    const series = exerciseSeries(item, metric);
    // Durate lunghe in minuti, così la scala ha numeri tondi.
    const inMinutes = metric === "duration" && Math.max(0, ...series.map((point) => point.value)) >= 300;
    const points = series.map((point) => ({ t: point.t, value: inMinutes ? roundTo(point.value / 60, 1) : point.value }));
    return {
      ...windowPoints(points, from),
      name: bandName(metric, inMinutes),
      formatValue: valueFormatter(metric, inMinutes),
      minSpan: minSpan(item, metric, inMinutes),
      floor: 0,
    };
  }

  function chartLabel(item: ExerciseHistory, metrics: readonly ExerciseMetric[]): string {
    switch (item.measure) {
      case "reps":
        return metrics.includes("weight")
          ? "Carico massimo e ripetizioni massime in una serie, per allenamento"
          : "Ripetizioni massime in una serie, per allenamento";
      case "time":
        return "Serie più lunga, per allenamento";
      case "cardio":
        return metrics.includes("distance") ? "Durata e distanza totali per allenamento" : "Durata totale per allenamento";
    }
  }

  function bandName(metric: ExerciseMetric, inMinutes: boolean): string {
    switch (metric) {
      case "weight":
        return "Carico (kg)";
      case "reps":
        return "Ripetizioni";
      case "duration":
        return inMinutes ? "Durata (min)" : "Durata (s)";
      case "distance":
        return "Distanza (km)";
    }
  }

  /** Ampiezza minima della scala: le piccole differenze tra un allenamento e l'altro restano piccole. */
  function minSpan(item: ExerciseHistory, metric: ExerciseMetric, inMinutes: boolean): number {
    switch (metric) {
      case "weight":
        return 10;
      case "reps":
        return 10;
      case "distance":
        return 2;
      case "duration": {
        const seconds = item.measure === "cardio" ? 600 : 60;
        return inMinutes ? seconds / 60 : seconds;
      }
    }
  }

  function valueFormatter(chartMetric: ExerciseMetric, inMinutes: boolean): (value: number) => string {
    switch (chartMetric) {
      case "weight":
        return formatKg;
      case "reps":
        return (value) => `${formatNumber(value, 0)} rip.`;
      case "duration":
        return inMinutes ? (value) => `${formatNumber(value, 1)} min` : (value) => `${formatNumber(value, 0)} s`;
      case "distance":
        return formatKm;
    }
  }

  /** Il risultato di un allenamento, a parole: "40 kg × 10", "12 rip.", "45 s", "25 min · 3,2 km". */
  function describeEntry(item: ExerciseHistory, entry: ExerciseSessionEntry): string {
    switch (item.measure) {
      case "reps":
        return entry.maxWeightKg > 0 ? `${formatKg(entry.maxWeightKg)} × ${entry.maxReps}` : `${entry.maxReps} rip.`;
      case "time":
        return entry.maxWeightKg > 0
          ? `${formatDuration(entry.maxDurationSeconds)} · ${formatKg(entry.maxWeightKg)}`
          : formatDuration(entry.maxDurationSeconds);
      case "cardio":
        return joinParts([
          formatDuration(entry.totalDurationSeconds),
          entry.totalDistanceKm === null ? "" : formatKm(entry.totalDistanceKm),
        ]);
    }
  }
</script>

{#if !history || !chart}
  <ScreenHeader title="Esercizio" {back} />
  <div class="page">
    <EmptyState icon="trend-up" title="Nessun dato per questo esercizio">
      L'andamento e i record compaiono dopo il primo allenamento concluso con almeno una serie di questo esercizio.
    </EmptyState>
  </div>
{:else}
  {@const records = exerciseRecords(history)}
  {@const last = history.entries.at(-1)}
  <ScreenHeader title={history.name} eyebrow={history.group} {back} />

  <div class="page">
    <Card title="Andamento">
      <SegmentedControl bind:value={statsView.exercisePeriod} options={periods} label="Periodo del grafico" />
      {#if chart.empty}
        <p class="note">
          Nessun allenamento {periodNames[period]}.
          {#if last}
            L'ultimo è {withArticle("del", formatShortDate(new Date(last.startedAt), now))}: {describeEntry(history, last)}.
          {/if}
        </p>
      {:else}
        <LineChart
          bands={chart.bands}
          label={chart.label}
          from={chart.range.from}
          to={chart.range.to}
          separator={chart.separator}
          replay={period}
        />
        <p class="note">{chart.label}, solo con le serie completate.</p>
      {/if}
    </Card>

    <List title="Record personali">
      {#if last}
        <ListRow
          icon="clock-counter-clockwise"
          title="Ultima volta"
          subtitle={formatShortDate(new Date(last.startedAt))}
          value={describeEntry(history, last)}
        />
      {/if}
      {#if records.measure === "reps"}
        <ListRow
          icon="trophy"
          iconTone="warning"
          title="Record di carico"
          value={records.bestWeightKg > 0 ? formatKg(records.bestWeightKg) : "Corpo libero"}
        />
        <ListRow icon="trophy" iconTone="warning" title="Record di ripetizioni" value={`${records.bestReps} rip.`} />
      {:else if records.measure === "time"}
        <ListRow icon="trophy" iconTone="warning" title="Serie più lunga" value={formatDuration(records.bestDurationSeconds)} />
      {:else}
        {#if records.bestDistanceKm !== null}
          <ListRow icon="trophy" iconTone="warning" title="Distanza più lunga" value={formatKm(records.bestDistanceKm)} />
        {/if}
        <ListRow icon="trophy" iconTone="warning" title="Durata più lunga" value={formatDuration(records.bestDurationSeconds)} />
      {/if}
    </List>

    <List
      title="Allenamenti"
      footer={recent.length > 1 ? "Dal più recente. Tocca un allenamento per il dettaglio." : "Tocca l'allenamento per il dettaglio."}
    >
      {#each recent.slice(0, shown) as entry (entry.sessionId)}
        {@const route = { name: "session-detail" as const, sessionId: entry.sessionId }}
        <ListRow
          title={formatShortDate(new Date(entry.startedAt))}
          subtitle={countLabel(entry.sets, "serie completata", "serie completate")}
          value={describeEntry(history, entry)}
          href="#{routePath(route)}"
          onclick={(event) => {
            event.preventDefault();
            router.navigate(route);
          }}
        />
      {/each}
    </List>
    {#if recent.length > shown}
      <Button variant="secondary" full onclick={() => (shown += pageSize)}>Mostra altri allenamenti</Button>
    {/if}
  </div>
{/if}

<style>
  .note {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.45;
  }
</style>
