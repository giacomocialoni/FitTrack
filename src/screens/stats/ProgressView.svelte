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
    otherGroup,
    recentRecord,
    recentRecordDays,
    weekNumbers,
    weekSetsByGroup,
    weeklyGroupSets,
  } from "../../lib/domain/progress";
  import { isConcluded } from "../../lib/domain/sessions";
  import { muscleGroups } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { router } from "../../lib/state/router.svelte";
  import { routePath } from "../../lib/state/routes";
  import { statsView } from "../../lib/state/stats-view.svelte";
  import { minuteClock } from "../../lib/state/today.svelte";
  import BarChart from "../../lib/ui/BarChart.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Chip from "../../lib/ui/Chip.svelte";
  import type { BarDatum } from "../../lib/ui/charts";
  import { formatKm } from "../../lib/ui/describe";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import {
    formatDuration,
    formatKg,
    formatLongDate,
    formatNumber,
    formatShortDate,
    joinParts,
    withArticle,
  } from "../../lib/ui/format";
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

  /** I gruppi dell'elenco esercizi, nell'ordine del catalogo; poi quelli scritti a mano e infine «Altro». */
  const exerciseGroups = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const history of exercises) {
      counts.set(history.group, (counts.get(history.group) ?? 0) + 1);
    }
    const known: string[] = muscleGroups.filter((item) => counts.has(item));
    const written = [...counts.keys()]
      .filter((item) => !known.includes(item) && item !== otherGroup)
      .sort((first, second) => first.localeCompare(second, "it-IT"));
    const names = [...known, ...written, ...(counts.has(otherGroup) ? [otherGroup] : [])];
    return names.map((name) => ({ name, count: counts.get(name) ?? 0 }));
  });
  // Un gruppo scelto che non c'è più (per esempio dopo un ripristino) vale come «Tutti».
  const exerciseGroup = $derived(
    exerciseGroups.some((item) => item.name === statsView.exerciseGroup) ? statsView.exerciseGroup : null,
  );
  const shownExercises = $derived(
    exerciseGroup === null ? exercises : exercises.filter((history) => history.group === exerciseGroup),
  );
  const records = $derived(new Map(exercises.map((history) => [history.exerciseId, recentRecord(history, today)])));
  const anyRecord = $derived(shownExercises.some((history) => records.get(history.exerciseId)));

  let groupRow = $state<HTMLElement>();
  $effect(() => {
    // Tornando in Stats il filtro scelto resta in vista, anche se è in fondo alla fila.
    const chip = groupRow?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (groupRow && chip) {
      groupRow.scrollLeft = chip.offsetLeft - (groupRow.clientWidth - chip.offsetWidth) / 2;
    }
  });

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
    return {
      label: periodNames[period.days],
      value: period.current,
      format: (value: number) => formatNumber(value, 0),
      detail,
      detailLabel,
    };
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
        { label: "Allenamenti", value: week.workouts },
        { label: "Serie", value: week.sets },
        { label: "Volume", value: Math.round(week.volumeKg), format: formatKg },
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

  <List
    title="Esercizi"
    footer={anyRecord
      ? `Tocca un esercizio per l'andamento e i record personali. Il trofeo segna un record battuto negli ultimi ${recentRecordDays} giorni.`
      : "Tocca un esercizio per l'andamento e i record personali."}
  >
    {#snippet toolbar()}
      {#if exerciseGroups.length > 1}
        <div class="groups" role="group" aria-label="Gruppo muscolare" bind:this={groupRow}>
          <Chip
            label="Tutti"
            count={exercises.length}
            selected={exerciseGroup === null}
            onclick={() => (statsView.exerciseGroup = null)}
          />
          {#each exerciseGroups as item (item.name)}
            <Chip
              label={item.name}
              count={item.count}
              selected={exerciseGroup === item.name}
              onclick={() => (statsView.exerciseGroup = exerciseGroup === item.name ? null : item.name)}
            />
          {/each}
        </div>
      {/if}
    {/snippet}
    {#each shownExercises as history (history.exerciseId)}
      {@const exercise = getExercise(history.exerciseId)}
      {@const route = { name: "exercise-progress" as const, exerciseId: history.exerciseId }}
      {@const record = records.get(history.exerciseId)}
      <ListRow
        title={history.name}
        subtitle={joinParts([exerciseGroup === null ? history.group : "", lastTime(history)])}
        value={record ? undefined : mainRecord(history)}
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
        {#snippet trailing()}
          {#if record}
            <span class="record">
              <Icon name="trophy" size={16} />
              <span class="visually-hidden">
                Record battuto {withArticle("il", formatShortDate(new Date(record.startedAt), today))}:
              </span>
              {mainRecord(history)}
            </span>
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

  .groups {
    display: flex;
    position: relative;
    gap: var(--space-2);
    margin: 0 calc(-1 * var(--page-padding));
    padding: var(--space-1) var(--page-padding);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .groups::-webkit-scrollbar {
    display: none;
  }

  .record {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    color: var(--text);
    font-size: 16px;
    font-weight: 600;
    white-space: nowrap;
  }

  .record :global(.icon) {
    color: var(--warning);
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
