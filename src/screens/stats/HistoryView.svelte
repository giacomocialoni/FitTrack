<script lang="ts">
  import { fromDateKey, toDateKey } from "../../lib/domain/dates";
  import { groupByMonth, type HistoryFilter, historyCounts, historyList, historyTotals } from "../../lib/domain/history";
  import { sessionPercent } from "../../lib/domain/sessions";
  import type { Session } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { router } from "../../lib/state/router.svelte";
  import { routePath } from "../../lib/state/routes";
  import { statsView } from "../../lib/state/stats-view.svelte";
  import { minuteClock } from "../../lib/state/today.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Chip from "../../lib/ui/Chip.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { formatMonthYear, formatTime, formatTotalTime, formatWorkoutDuration, joinParts } from "../../lib/ui/format";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import StatTiles from "../../lib/ui/StatTiles.svelte";

  const monthsStep = 6;
  const filters: { value: HistoryFilter; label: string }[] = [
    { value: "all", label: "Tutti" },
    { value: "completed", label: "Completati" },
    { value: "partial", label: "Parziali" },
  ];
  const emptyFilter: Record<HistoryFilter, string> = {
    all: "",
    completed: "Nessun allenamento completato.",
    partial: "Nessun allenamento parziale: finora hai sempre completato tutto.",
  };

  const today = $derived(fromDateKey(toDateKey(minuteClock.now)));
  const counts = $derived(historyCounts(app.data.sessions));
  const sessions = $derived(historyList(app.data.sessions, statsView.historyFilter));
  const totals = $derived(historyTotals(sessions));
  const months = $derived(groupByMonth(sessions));
  const shownMonths = $derived(months.slice(0, statsView.historyMonths));

  const weekday = new Intl.DateTimeFormat("it-IT", { weekday: "short" });

  // Completato è la norma: si segnalano solo i parziali, e la riga resta corta.
  function describeSession(session: Session): string {
    return joinParts([
      formatTime(new Date(session.startedAt)),
      formatWorkoutDuration(session.elapsedSeconds),
      session.status === "partial" ? "Parziale" : "",
    ]);
  }

  function rowLabel(session: Session): string {
    const date = new Date(session.startedAt);
    return `${weekday.format(date)} ${date.getDate()}`;
  }
</script>

{#if counts.all === 0}
  <EmptyState icon="clock-counter-clockwise" title="Lo storico è vuoto" level={2}>
    Ogni allenamento concluso finisce qui, dal più recente: potrai rivederlo, aggiungere note o eliminarlo.
    {#snippet actions()}
      <Button variant="secondary" icon="barbell" onclick={() => router.navigate({ name: "workout" })}>Vai alle schede</Button>
    {/snippet}
  </EmptyState>
{:else}
  <div class="filters" role="group" aria-label="Quali allenamenti mostrare">
    {#each filters as filter (filter.value)}
      <Chip
        label={filter.label}
        selected={statsView.historyFilter === filter.value}
        onclick={() => (statsView.historyFilter = filter.value)}
      />
    {/each}
  </div>

  {#if sessions.length === 0}
    <p class="note">{emptyFilter[statsView.historyFilter]}</p>
  {:else}
    <Card>
      <StatTiles
        tiles={[
          { label: "Allenamenti", value: String(totals.sessions) },
          { label: "Serie", value: String(totals.sets) },
          { label: "Tempo", value: formatTotalTime(totals.seconds) },
        ]}
      />
    </Card>

    {#each shownMonths as month (month.key)}
      <List title={formatMonthYear(month.month)}>
        {#each month.sessions as session (session.id)}
          {@const route = { name: "session-detail" as const, sessionId: session.id }}
          <ListRow
            title={session.planName}
            subtitle={describeSession(session)}
            value="{sessionPercent(session)}%"
            href="#{routePath(route)}"
            onclick={(event) => {
              event.preventDefault();
              router.navigate(route);
            }}
          >
            {#snippet leading()}
              <span class="day" aria-hidden="true">
                <span class="weekday">{weekday.format(new Date(session.startedAt))}</span>
                <span class="date num">{new Date(session.startedAt).getDate()}</span>
              </span>
              <span class="visually-hidden">{rowLabel(session)},</span>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    {/each}

    {#if months.length > shownMonths.length}
      <Button variant="secondary" full onclick={() => (statsView.historyMonths += monthsStep)}>
        Mostra i mesi precedenti
      </Button>
    {/if}
  {/if}
{/if}

<style>
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .note {
    padding: 0 var(--space-4);
    color: var(--text-2);
    font-size: 15px;
    line-height: 1.45;
  }

  .day {
    display: grid;
    flex: none;
    justify-items: center;
    width: 40px;
    padding: 2px 0;
    border-radius: var(--radius-sm);
    background: var(--fill);
    line-height: 1.1;
  }

  .weekday {
    color: var(--text-2);
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
  }

  .date {
    font-size: 17px;
    font-weight: 750;
  }
</style>
