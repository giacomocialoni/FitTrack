<script lang="ts">
  import { untrack } from "svelte";
  import { calendarDay, compareMonths, indexCalendar, monthOf } from "../../lib/domain/calendar";
  import { fromDateKey, toDateKey } from "../../lib/domain/dates";
  import { greetingFor } from "../../lib/domain/greeting";
  import { overview } from "../../lib/domain/overview";
  import { app } from "../../lib/state/app.svelte";
  import { minuteClock } from "../../lib/state/today.svelte";
  import { formatLongDate } from "../../lib/ui/format";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SettingsButton from "../SettingsButton.svelte";
  import CalendarCard from "./CalendarCard.svelte";
  import DayDetail from "./DayDetail.svelte";
  import MigrationNotice from "./MigrationNotice.svelte";
  import NextWorkout from "./NextWorkout.svelte";
  import TodayCard from "./TodayCard.svelte";
  import WeekCard from "./WeekCard.svelte";

  // Giorno e ora seguono l'orologio: un'app lasciata aperta passa da sola al giorno dopo.
  const now = $derived(minuteClock.now);
  const todayKey = $derived(toDateKey(now));
  const today = $derived(fromDateKey(todayKey));
  const greeting = $derived(greetingFor(now.getHours()));

  const preferences = $derived(app.preferences);
  const stats = $derived(overview(app.data.sessions, preferences.weeklyGoal, today));
  const index = $derived(
    indexCalendar({ sessions: app.data.sessions, creatine: app.data.creatine, restDays: preferences.restDays }),
  );
  const monthName = $derived(new Intl.DateTimeFormat("it-IT", { month: "long" }).format(today));

  let month = $state(monthOf(new Date()));
  let selected = $state(toDateKey(new Date()));
  const day = $derived(calendarDay(selected, index, today));

  // A mezzanotte, chi guardava oggi passa al nuovo oggi; il resto della scelta resta com'è.
  let followedToday = untrack(() => todayKey);
  $effect(() => {
    const key = todayKey;
    untrack(() => {
      if (key === followedToday) {
        return;
      }
      const previous = fromDateKey(followedToday);
      if (selected === followedToday) {
        selected = key;
      }
      if (compareMonths(month, monthOf(previous)) === 0) {
        month = monthOf(fromDateKey(key));
      }
      followedToday = key;
    });
  });
</script>

<ScreenHeader title={greeting} eyebrow={formatLongDate(today)}>
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page">
  {#if app.migrationNotice}
    <MigrationNotice notice={app.migrationNotice} ondismiss={() => app.dismissMigrationNotice()} />
  {/if}

  <NextWorkout />
  <WeekCard overview={stats} {monthName} />
  <TodayCard {todayKey} />

  <div class="calendar">
    <CalendarCard {index} {today} bind:month bind:selected />
    <DayDetail {day} {today} />
  </div>
</div>

<style>
  .calendar {
    display: grid;
    gap: var(--space-5);
  }
</style>
