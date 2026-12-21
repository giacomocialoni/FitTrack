<script lang="ts">
  import { fly } from "svelte/transition";
  import {
    type CalendarDay,
    type CalendarIndex,
    calendarMonth,
    compareMonths,
    type MonthRef,
    monthOf,
    shiftMonth,
  } from "../../lib/domain/calendar";
  import { fromDateKey, toDateKey } from "../../lib/domain/dates";
  import { planCategoryLabels } from "../../lib/domain/types";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import { formatLongDate, formatMonthYear } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import { motion } from "../../lib/ui/motion.svelte";
  import Ring from "../../lib/ui/Ring.svelte";

  interface Props {
    index: CalendarIndex;
    /** Oggi, a mezzanotte. */
    today: Date;
    /** Mese mostrato. */
    month: MonthRef;
    /** Giorno selezionato, AAAA-MM-GG. */
    selected: string;
  }

  let { index, today, month = $bindable(), selected = $bindable() }: Props = $props();

  const titleId = $props.id();
  const current = $derived(monthOf(today));
  const todayKey = $derived(toDateKey(today));
  const view = $derived(calendarMonth(month, index, today));
  const firstDay = $derived(new Date(month.year, month.month, 1));
  const atCurrent = $derived(compareMonths(month, current) >= 0);
  const showRestLegend = $derived(index.restDays.size > 0);
  const weekdays = [
    ["L", "lunedì"],
    ["M", "martedì"],
    ["M", "mercoledì"],
    ["G", "giovedì"],
    ["V", "venerdì"],
    ["S", "sabato"],
    ["D", "domenica"],
  ] as const;

  /** Da che parte entra il mese nuovo: 1 da destra (successivo), -1 da sinistra. */
  let direction = $state(0);

  function go(delta: number): void {
    const next = shiftMonth(month, delta);
    if (compareMonths(next, current) > 0) {
      return;
    }
    direction = delta;
    month = next;
  }

  function goToday(): void {
    direction = compareMonths(current, month) >= 0 ? 1 : -1;
    month = current;
    selected = todayKey;
  }

  // Swipe orizzontale sui giorni: cambia mese. Quello verticale resta lo scorrimento della pagina.
  let swipe: { id: number; x: number; y: number } | null = null;
  let swiped = false;

  function swipeStart(event: PointerEvent): void {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    swiped = false;
  }

  function swipeEnd(event: PointerEvent): void {
    if (!swipe || swipe.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      swiped = true;
      go(dx < 0 ? 1 : -1);
    }
  }

  function select(day: CalendarDay): void {
    // Il tocco che chiude uno swipe non seleziona un giorno.
    if (swiped) {
      swiped = false;
      return;
    }
    selected = day.key;
  }

  /** La percentuale si scrive solo se manca qualcosa: al 100% lo dice già l'anello verde. */
  function partialPercent(day: CalendarDay): number | null {
    return day.workout && day.workout.percent < 100 ? day.workout.percent : null;
  }

  function describeDay(day: CalendarDay): string {
    const date = formatLongDate(fromDateKey(day.key), today);
    const details: string[] = [];
    if (day.workout) {
      details.push(`${planCategoryLabels[day.workout.category]}, ${day.workout.percent}%`);
    } else if (day.restDay) {
      details.push("giorno di riposo");
    } else if (!day.future) {
      details.push("nessun allenamento");
    }
    if (day.creatine) {
      details.push("creatina presa");
    }
    const name = day.today ? `Oggi, ${date}` : date;
    return details.length === 0 ? name : `${name}: ${details.join("; ")}`;
  }
</script>

<section class="calendar" aria-labelledby={titleId}>
  <header class="bar">
    <h2 id={titleId} class="month" aria-live="polite">{formatMonthYear(firstDay)}</h2>
    {#if !atCurrent || selected !== todayKey}
      <button type="button" class="today-button" onclick={goToday}>Oggi</button>
    {/if}
    <IconButton icon="caret-left" label="Mese precedente" size="sm" onclick={() => go(-1)} />
    <IconButton icon="caret-right" label="Mese successivo" size="sm" disabled={atCurrent} onclick={() => go(1)} />
  </header>

  <div class="weekdays" aria-hidden="true">
    {#each weekdays as [initial, name] (name)}<span title={name}>{initial}</span>{/each}
  </div>

  <div
    class="days"
    role="group"
    aria-label="Giorni di {formatMonthYear(firstDay)}"
    onpointerdown={swipeStart}
    onpointerup={swipeEnd}
    onpointercancel={() => (swipe = null)}
  >
    {#key `${month.year}-${month.month}`}
      <div class="grid" in:fly={{ x: direction * 48, duration: motion(direction === 0 ? 0 : 220), opacity: 0 }}>
        {#each view.weeks as week, row (row)}
          <!-- Una settimana senza segni è più bassa: lo spazio per percentuali e icone c'è solo se serve. -->
          {@const percents = week.some((day) => day !== null && partialPercent(day) !== null)}
          {@const marks = week.some((day) => day !== null && (day.workout !== null || day.restDay || day.creatine))}
          {#each week as day, column (day?.key ?? `vuoto-${row}-${column}`)}
            {#if day}
              {@const partial = partialPercent(day)}
              <button
                type="button"
                class="day"
                class:today={day.today}
                class:selected={day.key === selected}
                class:future={day.future}
                disabled={day.future}
                aria-pressed={day.key === selected}
                aria-current={day.today ? "date" : undefined}
                aria-label={describeDay(day)}
                onclick={() => select(day)}
              >
                {#if day.workout}
                  <Ring
                    value={day.workout.percent / 100}
                    label=""
                    size={32}
                    thickness={3}
                    tone={day.workout.percent >= 100 ? "success" : "accent"}
                  >
                    <span class="number num">{fromDateKey(day.key).getDate()}</span>
                  </Ring>
                {:else}
                  <span class="plain"><span class="number num">{fromDateKey(day.key).getDate()}</span></span>
                {/if}
                {#if percents}<span class="percent num">{partial === null ? "" : `${partial}%`}</span>{/if}
                {#if marks}
                  <span class="marks">
                    {#if day.workout}
                      <CategoryIcon category={day.workout.category} size={13} />
                    {:else if day.restDay}
                      <Icon name="moon" size={12} />
                    {/if}
                    {#if day.creatine}<span class="creatine"><Icon name="pill" size={12} /></span>{/if}
                  </span>
                {/if}
              </button>
            {:else}
              <span class="blank"></span>
            {/if}
          {/each}
        {/each}
      </div>
    {/key}
  </div>

  <ul class="legend" aria-label="Legenda">
    <li><span class="legend-ring" aria-hidden="true"></span>Allenamento: categoria e percentuale</li>
    <li><Icon name="pill" size={13} />Creatina</li>
    {#if showRestLegend}<li><Icon name="moon" size={13} />Riposo programmato</li>{/if}
  </ul>

  <dl class="summary">
    <div>
      <dt>{view.summary.workouts === 1 ? "allenamento" : "allenamenti"}</dt>
      <dd class="figure">{view.summary.workouts}</dd>
    </div>
    <div>
      <dt>percentuale media</dt>
      <dd class="figure">{view.summary.averagePercent === null ? "—" : `${view.summary.averagePercent}%`}</dd>
    </div>
    <div>
      <dt>{view.summary.creatineDays === 1 ? "giorno di creatina" : "giorni di creatina"}</dt>
      <dd class="figure">{view.summary.creatineDays}</dd>
    </div>
  </dl>
</section>

<style>
  .calendar {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-3) var(--space-5);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--touch);
    padding: 0 var(--space-1) 0 var(--space-2);
  }

  .month {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 19px;
    font-weight: 800;
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Disegnato piccolo, ma con un'area di tocco di 44 px. */
  .today-button {
    position: relative;
    min-height: 32px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-full);
    background: var(--accent-soft);
    color: var(--accent-text);
    font-size: 15px;
    font-weight: 700;
  }

  .today-button::after {
    position: absolute;
    inset: -6px 0;
    content: "";
  }

  .weekdays,
  .grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }

  .weekdays span {
    color: var(--text-2);
    font-size: 12px;
    font-weight: 700;
    text-align: center;
  }

  .days {
    overflow: hidden;
    touch-action: pan-y;
  }

  .grid {
    row-gap: 2px;
  }

  .day {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 2px;
    min-width: 0;
    padding: 5px 0 4px;
    border-radius: var(--radius-md);
    transition: background-color var(--duration-fast) var(--ease-out);
  }

  .day.selected {
    background: var(--fill);
  }

  .day:active:not(:disabled) {
    background: var(--fill-strong);
  }

  .plain {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
  }

  .number {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: var(--radius-full);
    font-size: 14px;
    font-weight: 600;
  }

  .today .number {
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 800;
  }

  .future .number {
    color: var(--text-3);
  }

  .day:disabled {
    cursor: default;
  }

  .percent {
    height: 13px;
    color: var(--text-2);
    font-size: 11px;
    font-weight: 600;
    line-height: 13px;
    letter-spacing: -0.02em;
  }

  .marks {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    height: 14px;
    color: var(--text-2);
  }

  .creatine {
    display: inline-flex;
    color: var(--accent-text);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    padding: 0 var(--space-2);
    color: var(--text-2);
    font-size: 13px;
  }

  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .legend-ring {
    width: 13px;
    height: 13px;
    border: 2px solid var(--accent);
    border-radius: var(--radius-full);
  }

  .summary {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
    margin: var(--space-1) var(--space-2) 0;
    padding-top: var(--space-4);
    border-top: 1px solid var(--separator);
  }

  .summary div {
    display: flex;
    flex-direction: column-reverse;
    gap: 2px;
  }

  dt {
    color: var(--text-2);
    font-size: 13px;
    line-height: 1.25;
  }

  dd {
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
  }
</style>
