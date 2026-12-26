<script lang="ts">
  import { untrack } from "svelte";
  import { calendarDay, indexCalendar } from "../../lib/domain/calendar";
  import { fromDateKey, toDateKey } from "../../lib/domain/dates";
  import { greetingFor } from "../../lib/domain/greeting";
  import { overview } from "../../lib/domain/overview";
  import { app } from "../../lib/state/app.svelte";
  import { homeView } from "../../lib/state/home-view.svelte";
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

  const day = $derived(calendarDay(homeView.selected, index, today));

  // Aumentate dall'ultima volta che si è vista la Home: la fiamma si accende, una volta sola.
  const streakGrew = untrack(() => homeView.noteStreak(stats.streak));

  // A mezzanotte (o tornando sulla Home un altro giorno), chi guardava oggi passa al nuovo oggi.
  $effect(() => {
    const key = todayKey;
    untrack(() => homeView.follow(key));
  });
</script>

<ScreenHeader title={greeting} eyebrow={formatLongDate(today)}>
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page cascade">
  {#if app.migrationNotice}
    <MigrationNotice notice={app.migrationNotice} ondismiss={() => app.dismissMigrationNotice()} />
  {/if}

  <NextWorkout />
  <WeekCard overview={stats} {monthName} {streakGrew} />
  <TodayCard {todayKey} />

  <div class="calendar">
    <CalendarCard {index} {today} bind:month={homeView.month} bind:selected={homeView.selected} />
    <DayDetail {day} {today} />
  </div>
</div>

<style>
  .calendar {
    display: grid;
    gap: var(--space-5);
  }
</style>
