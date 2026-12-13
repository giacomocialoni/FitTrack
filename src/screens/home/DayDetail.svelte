<script lang="ts">
  import type { CalendarDay } from "../../lib/domain/calendar";
  import { fromDateKey } from "../../lib/domain/dates";
  import { sessionPercent } from "../../lib/domain/sessions";
  import type { Session } from "../../lib/domain/types";
  import { dailyActions } from "../../lib/state/daily-actions";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import { sessionStatusLabels } from "../../lib/ui/describe";
  import { capitalize, formatLongDate, formatTime, formatWorkoutDuration, joinParts } from "../../lib/ui/format";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";

  interface Props {
    day: CalendarDay;
    /** Oggi, a mezzanotte. */
    today: Date;
  }

  let { day, today }: Props = $props();

  const title = $derived.by(() => {
    const date = formatLongDate(fromDateKey(day.key), today);
    return day.today ? `Oggi, ${date}` : capitalize(date);
  });
  // Si può sovrascrivere: l'interruttore cambia subito, e torna indietro se il salvataggio non riesce.
  let creatine = $derived(day.creatine);

  function describeSession(session: Session): string {
    return joinParts([
      formatTime(new Date(session.startedAt)),
      formatWorkoutDuration(session.elapsedSeconds),
      sessionStatusLabels[session.status],
    ]);
  }
</script>

<List title={title}>
  {#each day.sessions as session (session.id)}
    <ListRow title={session.planName} subtitle={describeSession(session)} value="{sessionPercent(session)}%">
      {#snippet leading()}
        <CategoryIcon category={session.planCategory} size={22} tile />
      {/snippet}
    </ListRow>
  {:else}
    <ListRow
      icon={day.restDay ? "moon" : "calendar-blank"}
      title={day.restDay ? "Giorno di riposo" : "Nessun allenamento"}
      subtitle={day.restDay ? "Programmato nelle impostazioni" : undefined}
    />
  {/each}
  {#if !day.future}
    <ListRow
      icon="pill"
      iconTone="accent"
      title="Creatina"
      subtitle={creatine ? "Presa" : "Non presa"}
      bind:checked={creatine}
      onchange={(taken) => void dailyActions.setCreatine(day.key, taken)}
    />
  {/if}
</List>
