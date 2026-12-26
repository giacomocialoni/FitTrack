<script lang="ts">
  import {
    latestWeight,
    recentWeights,
    type WeightPeriod,
    weightPoints,
    weightWindow,
  } from "../../lib/domain/body-weight";
  import { toDateKey } from "../../lib/domain/dates";
  import type { BodyWeightEntry } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { statsView } from "../../lib/state/stats-view.svelte";
  import { minuteClock } from "../../lib/state/today.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CountUp from "../../lib/ui/CountUp.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import {
    capitalize,
    formatShortDate,
    formatTime,
    formatWeight,
    formatWeightChange,
    joinParts,
    withArticle,
  } from "../../lib/ui/format";
  import { windowPoints } from "../../lib/ui/charts";
  import LineChart from "../../lib/ui/LineChart.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import SegmentedControl from "../../lib/ui/SegmentedControl.svelte";
  import WeightEntrySheet from "../weight/WeightEntrySheet.svelte";

  const periods: { value: WeightPeriod; label: string }[] = [
    { value: 7, label: "7 giorni" },
    { value: 30, label: "30 giorni" },
    { value: 365, label: "12 mesi" },
  ];
  const periodNames: Record<WeightPeriod, string> = { 7: "negli ultimi 7 giorni", 30: "negli ultimi 30 giorni", 365: "negli ultimi 12 mesi" };

  const now = $derived(minuteClock.now);
  const entries = $derived(app.data.bodyWeight);
  const latest = $derived(latestWeight(entries));
  const recent = $derived(recentWeights(entries, 5));
  const period = $derived(statsView.weightPeriod);
  const range = $derived(weightWindow(period, now));
  // Le misure del periodo e l'ultima prima: la linea entra da lì.
  const series = $derived(windowPoints(weightPoints(entries), range.from));

  let sheetOpen = $state(false);
  let editing = $state<BodyWeightEntry | null>(null);

  function openSheet(entry: BodyWeightEntry | null): void {
    editing = entry;
    sheetOpen = true;
  }

  function when(entry: BodyWeightEntry): string {
    const date = new Date(entry.measuredAt);
    return toDateKey(date) === toDateKey(now) ? `oggi, ${formatTime(date)}` : joinParts([formatShortDate(date, now), formatTime(date)]);
  }
</script>

{#if !latest}
  <EmptyState icon="scales" title="Nessuna misura del peso" level={2}>
    Registra il peso quando vuoi, anche con una data passata: qui vedrai l'andamento a 7 e 30 giorni e a 12 mesi.
    {#snippet actions()}
      <Button icon="plus" onclick={() => openSheet(null)}>Registra il peso</Button>
    {/snippet}
  </EmptyState>
{:else}
  <Card>
    <div class="latest">
      <div class="latest-text">
        <p class="label">Ultima misura</p>
        <!-- Fermo all'apertura: scorre dalla misura vecchia alla nuova quando se ne aggiunge una. -->
        <p class="value num">
          <CountUp value={latest.latest.weightKg} from={latest.latest.weightKg} format={formatWeight} />
        </p>
        <p class="detail">
          {#if latest.change !== null && latest.previous}
            {capitalize(formatWeightChange(latest.change))} rispetto {withArticle("al", formatShortDate(new Date(latest.previous.measuredAt), now))}
          {:else}
            La prima misura, {when(latest.latest)}
          {/if}
        </p>
      </div>
      <Button variant="secondary" icon="plus" onclick={() => openSheet(null)}>Aggiungi</Button>
    </div>
  </Card>

  <Card title="Andamento">
    <SegmentedControl bind:value={statsView.weightPeriod} options={periods} label="Periodo del grafico" />
    {#if series.points.length > 0}
      <LineChart
        bands={[{ name: "Peso (kg)", points: series.points, before: series.before, formatValue: formatWeight, minSpan: 4 }]}
        label="Peso corporeo {periodNames[period]}"
        from={range.from}
        to={range.to}
        replay={period}
      />
    {:else}
      <p class="note">
        Nessuna misura {periodNames[period]}.
        {#if series.before}
          L'ultima è {withArticle("del", formatShortDate(new Date(series.before.t), now))}: {formatWeight(series.before.value)}.
        {/if}
      </p>
    {/if}
  </Card>

  <List title="Ultime misure" footer="Tocca una misura per correggerla o eliminarla.">
    {#each recent as item (item.entry.id)}
      <ListRow
        title={formatWeight(item.entry.weightKg)}
        subtitle={when(item.entry)}
        value={item.change === null ? undefined : formatWeightChange(item.change)}
        chevron
        onclick={() => openSheet(item.entry)}
      />
    {/each}
  </List>
{/if}

<WeightEntrySheet bind:open={sheetOpen} entry={editing} />

<style>
  .latest {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .latest-text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .label {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
  }

  .value {
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .detail {
    color: var(--text-2);
    font-size: 14px;
  }

  .note {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.45;
  }
</style>
