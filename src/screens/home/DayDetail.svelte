<script lang="ts">
  import type { CalendarDay } from "../../lib/domain/calendar";
  import { fromDateKey } from "../../lib/domain/dates";
  import { sessionPercent } from "../../lib/domain/sessions";
  import type { Session } from "../../lib/domain/types";
  import { dailyActions } from "../../lib/state/daily-actions";
  import { router } from "../../lib/state/router.svelte";
  import { routePath } from "../../lib/state/routes";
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

  // Completato è la norma: si scrive solo «Parziale», e la riga resta corta (come nello storico).
  function describeSession(session: Session): string {
    return joinParts([
      formatTime(new Date(session.startedAt)),
      formatWorkoutDuration(session.elapsedSeconds),
      session.status === "partial" ? sessionStatusLabels.partial : "",
    ]);
  }
</script>

<List title={title}>
  {#each day.sessions as session (session.id)}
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
        <CategoryIcon category={session.planCategory} size={30} tile />
      {/snippet}
    </ListRow>
  {:else}
    <ListRow
      icon={day.restDay ? "moon" : "calendar-blank"}
      title={day.restDay ? "Giorno di riposo" : "Nessun allenamento"}
      subtitle={day.restDay ? "Programmato nelle impostazioni" : undefined}
    />
  {/each}
  <!-- La creatina di oggi è già tra le azioni del giorno, poco sopra (§6.1): qui sarebbe un doppione. -->
  {#if !day.future && !day.today}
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
