<script lang="ts">
  import { getExercise } from "../../lib/domain/catalog";
  import { fromDateKey, startOfWeek, toDateKey } from "../../lib/domain/dates";
  import {
    busiestGroup,
    exerciseHistories,
    exerciseRecords,
    type ExerciseHistory,
    type GroupPeriod,
    groupPeriods,
    weekNumbers,
    weekSetsByGroup,
    weeklyGroupSets,
  } from "../../lib/domain/progress";
  import { isConcluded } from "../../lib/domain/sessions";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { router } from "../../lib/state/router.svelte";
  import { routePath } from "../../lib/state/routes";
  import { statsView } from "../../lib/state/stats-view.svelte";
  import { minuteClock } from "../../lib/state/today.svelte";
  import BarChart from "../../lib/ui/BarChart.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import type { BarDatum } from "../../lib/ui/charts";
  import { formatKm } from "../../lib/ui/describe";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { formatDuration, formatKg, formatLongDate, formatNumber, formatShortDate, joinParts } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import RankBars from "../../lib/ui/RankBars.svelte";
  import StatTiles from "../../lib/ui/StatTiles.svelte";
  import ExerciseImages from "../exercises/ExerciseImages.svelte";
  import GroupPickerSheet from "./GroupPickerSheet.svelte";

  // Cambia solo a mezzanotte: i calcoli non si ripetono a ogni minuto.
  const todayKey = $derived(toDateKey(minuteClock.now));
  const today = $derived(fromDateKey(todayKey));
  const sessions = $derived(app.data.sessions);
  const hasHistory = $derived(sessions.some(isConcluded));

  const week = $derived(weekNumbers(sessions, today));
  const ranking = $derived(weekSetsByGroup(sessions, today));
  const group = $derived(statsView.group ?? busiestGroup(sessions, today));
  const periods = $derived(groupPeriods(sessions, group, today));
  const weeks = $derived(weeklyGroupSets(sessions, group, 12, today));
  const exercises = $derived(exerciseHistories(sessions));
  let pickerOpen = $state(false);

  const weekStart = $derived(formatLongDate(startOfWeek(today), today));
  const shortDay = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" });

  const bars = $derived(
    weeks.map((item, index): BarDatum => {
      const start = new Date(item.weekStart);
      const current = index === weeks.length - 1;
      return {
        key: String(item.weekStart),
        label: current ? "Questa settimana" : `Settimana dal ${shortDay.format(start)}`,
        axisLabel: index % 3 === 2 ? `${start.getDate()}/${start.getMonth() + 1}` : "",
        value: item.sets,
        highlight: current,
      };
    }),
  );

  const periodNames: Record<GroupPeriod["days"], string> = { 7: "7 giorni", 30: "30 giorni", 365: "365 giorni" };

  function periodTile(period: GroupPeriod) {
    const { change } = period;
    let detail: string;
    let detailLabel: string;
    if (change.kind === "none") {
      detail = "—";
      detailLabel = "nessuna serie nemmeno nel periodo prima";
    } else if (change.kind === "new") {
      detail = "Nuovo";
      detailLabel = "nessuna serie nel periodo prima";
    } else if (change.value === 0) {
      detail = "0%";
      detailLabel = "come nel periodo prima";
    } else {
      detail = `${change.value > 0 ? "+" : "−"}${Math.abs(change.value)}%`;
      detailLabel = `${Math.abs(change.value)}% ${change.value > 0 ? "in più" : "in meno"} rispetto al periodo prima`;
    }
    return { label: periodNames[period.days], value: formatNumber(period.current, 0), detail, detailLabel };
  }

  /** Il record più rappresentativo, a destra nella riga. */
  function mainRecord(history: ExerciseHistory): string {
    const records = exerciseRecords(history);
    switch (records.measure) {
      case "reps":
        return records.bestWeightKg > 0 ? formatKg(records.bestWeightKg) : `${records.bestReps} rip.`;
      case "time":
        return formatDuration(records.bestDurationSeconds);
      case "cardio":
        return records.bestDistanceKm !== null ? formatKm(records.bestDistanceKm) : formatDuration(records.bestDurationSeconds);
    }
  }

  function lastTime(history: ExerciseHistory): string {
    const last = history.entries.at(-1);
    return last ? `ultima ${formatShortDate(new Date(last.startedAt), today)}` : "";
  }
</script>

{#if !hasHistory}
  <EmptyState icon="chart-bar" title="Ancora nessun allenamento" level={2}>
    Quando concludi un allenamento, qui trovi la settimana in numeri, le serie per gruppo muscolare e i record di ogni
    esercizio.
    {#snippet actions()}
      <Button variant="secondary" icon="barbell" onclick={() => router.navigate({ name: "workout" })}>Vai alle schede</Button>
    {/snippet}
  </EmptyState>
{:else}
  <Card title="Questa settimana">
    <StatTiles
      tiles={[
        { label: "Allenamenti", value: String(week.workouts) },
        { label: "Serie", value: String(week.sets) },
        { label: "Volume", value: formatKg(Math.round(week.volumeKg)) },
      ]}
    />
    <p class="note">Da {weekStart}. Il volume somma carico × ripetizioni delle serie completate.</p>
  </Card>

  <Card title="Serie per gruppo muscolare">
    {#if ranking.length > 0}
      <RankBars
        items={ranking.map((item) => ({ key: item.group, label: item.group, value: item.sets }))}
        label="Serie completate questa settimana, per gruppo muscolare"
        formatValue={(value) => countLabel(value, "serie", "serie")}
      />
      <p class="note">Questa settimana, contando il gruppo principale di ogni esercizio.</p>
    {:else}
      <p class="note">Nessuna serie completata da lunedì.</p>
    {/if}
  </Card>

  <Card title="Analisi per gruppo">
    <button type="button" class="picker" onclick={() => (pickerOpen = true)} aria-haspopup="dialog">
      <span class="picker-label">Gruppo muscolare</span>
      <span class="picker-value">{group}</span>
      <Icon name="caret-down" size={18} />
    </button>
    <div class="chart">
      <h3 class="chart-title">Serie completate</h3>
      <StatTiles tiles={periods.map(periodTile)} />
    </div>
    <div class="chart">
      <h3 class="chart-title">Serie a settimana</h3>
      <BarChart bars={bars} label="Serie di {group} a settimana, nelle ultime 12 settimane" />
    </div>
    <p class="note">
      Contano anche le serie degli esercizi in cui {group} lavora come muscolo secondario. La variazione confronta ogni
      periodo con quello di pari durata appena prima.
    </p>
  </Card>

  <List title="Esercizi" footer="Tocca un esercizio per l'andamento e i record personali.">
    {#each exercises as history (history.exerciseId)}
      {@const exercise = getExercise(history.exerciseId)}
      {@const route = { name: "exercise-progress" as const, exerciseId: history.exerciseId }}
      <ListRow
        title={history.name}
        subtitle={joinParts([history.group, lastTime(history)])}
        value={mainRecord(history)}
        href="#{routePath(route)}"
        onclick={(event) => {
          event.preventDefault();
          router.navigate(route);
        }}
      >
        {#snippet leading()}
          {#if exercise}
            <ExerciseImages {exercise} variant="thumb" />
          {:else}
            <span class="thumb-fallback"><Icon name="barbell" /></span>
          {/if}
        {/snippet}
      </ListRow>
    {/each}
  </List>
{/if}

<GroupPickerSheet
  bind:open={pickerOpen}
  selected={group}
  {sessions}
  {today}
  onselect={(choice) => (statsView.group = choice)}
/>

<style>
  .note {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.45;
  }

  .picker {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--touch);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    background: var(--fill);
    color: var(--text);
    text-align: left;
  }

  .picker-label {
    flex: 1;
    color: var(--text-2);
    font-size: 14px;
    font-weight: 600;
  }

  .picker-value {
    font-size: 17px;
    font-weight: 700;
  }

  .chart {
    display: grid;
    gap: var(--space-2);
  }

  .chart-title {
    color: var(--text-2);
    font-size: 14px;
    font-weight: 600;
  }

  .thumb-fallback {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 36px;
    border-radius: var(--radius-sm);
    background: var(--fill);
    color: var(--text-2);
  }
</style>
