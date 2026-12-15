<script lang="ts">
  import {
    type ExerciseHistory,
    type ExerciseMetric,
    type ExerciseSessionEntry,
    exerciseHistories,
    exerciseMetrics,
    exerciseRecords,
    exerciseSeries,
  } from "../../lib/domain/progress";
  import { roundTo } from "../../lib/domain/sessions";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { router } from "../../lib/state/router.svelte";
  import { routePath, tabLabels } from "../../lib/state/routes";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { formatKm } from "../../lib/ui/describe";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { formatDuration, formatKg, formatNumber, formatShortDate, joinParts } from "../../lib/ui/format";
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
  const metricLabels: Record<ExerciseMetric, string> = {
    weight: "Carico",
    reps: "Ripetizioni",
    duration: "Durata",
    distance: "Distanza",
  };

  const history = $derived(exerciseHistories(app.data.sessions).find((item) => item.exerciseId === exerciseId));
  const back = $derived({ label: tabLabels[router.tab], onclick: () => router.back() });
  const metrics = $derived(history ? exerciseMetrics(history) : []);
  let chosen = $state<ExerciseMetric | null>(null);
  const metric = $derived(chosen !== null && metrics.includes(chosen) ? chosen : (metrics[0] ?? "reps"));
  let shown = $state(pageSize);

  const chart = $derived.by(() => {
    if (!history) {
      return null;
    }
    const series = exerciseSeries(history, metric);
    // Durate lunghe in minuti, così la scala ha numeri tondi.
    const inMinutes = metric === "duration" && Math.max(0, ...series.map((point) => point.value)) >= 300;
    return {
      points: series.map((point) => ({ t: point.t, value: inMinutes ? roundTo(point.value / 60, 1) : point.value })),
      label: chartLabel(history, metric),
      formatValue: valueFormatter(metric, inMinutes),
    };
  });

  const recent = $derived(history ? [...history.entries].reverse() : []);

  function chartLabel(item: ExerciseHistory, chartMetric: ExerciseMetric): string {
    switch (chartMetric) {
      case "weight":
        return "Carico massimo per allenamento";
      case "reps":
        return "Ripetizioni massime in una serie, per allenamento";
      case "duration":
        return item.measure === "cardio" ? "Durata totale per allenamento" : "Serie più lunga, per allenamento";
      case "distance":
        return "Distanza totale per allenamento";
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
      {#if metrics.length > 1}
        <SegmentedControl
          value={metric}
          options={metrics.map((value) => ({ value, label: metricLabels[value] }))}
          label="Cosa mostra il grafico"
          onchange={(value) => (chosen = value)}
        />
      {/if}
      <LineChart points={chart.points} label={chart.label} formatValue={chart.formatValue} />
      <p class="note">{chart.label}, solo con le serie completate.</p>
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
