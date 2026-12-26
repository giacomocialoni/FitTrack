<script lang="ts">
  import type { Overview } from "../../lib/domain/overview";
  import CountUp from "../../lib/ui/CountUp.svelte";
  import { describeDaysAgo } from "../../lib/ui/describe";
  import Icon from "../../lib/ui/Icon.svelte";
  import Ring from "../../lib/ui/Ring.svelte";

  interface Props {
    overview: Overview;
    /** Nome del mese in corso, minuscolo: "dicembre". */
    monthName: string;
    /** Le settimane di fila sono appena aumentate: la fiamma si accende. */
    streakGrew?: boolean;
  }

  let { overview, monthName, streakGrew = false }: Props = $props();

  const titleId = $props.id();
  const week = $derived(overview.week);
  const missing = $derived(Math.max(0, week.goal - week.done));
  const workoutWord = (count: number) => (count === 1 ? "allenamento" : "allenamenti");
</script>

<section class="week" aria-labelledby={titleId}>
  <div class="goal">
    <Ring
      value={week.done / week.goal}
      label="{week.done} {workoutWord(week.done)} su {week.goal} questa settimana"
      size={108}
      thickness={11}
      tone={week.reached ? "success" : "accent"}
      draw
    >
      <span class="count figure"><CountUp value={week.done} /><span class="of">/{week.goal}</span></span>
    </Ring>
    <div class="goal-text">
      <h2 id={titleId} class="overline">Questa settimana</h2>
      {#if week.reached}
        <p class="status reached"><Icon name="check-circle-fill" size={22} />Obiettivo raggiunto</p>
      {:else}
        <p class="status">{missing === 1 ? "Ne manca 1" : `Ne mancano ${missing}`}</p>
      {/if}
      <p class="goal-detail">Obiettivo: {week.goal} {workoutWord(week.goal)} a settimana</p>
    </div>
  </div>

  <ul class="facts">
    <li>
      <span class="flame" class:lit={streakGrew}><Icon name="flame" size={20} /></span>
      <span><strong class="figure"><CountUp value={overview.streak} /></strong> {overview.streak === 1 ? "settimana" : "settimane"} di fila con l'obiettivo</span>
    </li>
    <li>
      <Icon name="calendar-blank" size={20} />
      <span><strong class="figure"><CountUp value={overview.month} /></strong> {workoutWord(overview.month)} a {monthName}</span>
    </li>
    <li>
      <Icon name="clock" size={20} />
      {#if overview.daysSinceLast === null}
        <span>Ancora nessun allenamento</span>
      {:else}
        <span>Ultimo allenamento <strong>{describeDaysAgo(overview.daysSinceLast)}</strong></span>
      {/if}
    </li>
  </ul>
</section>

<style>
  .week {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .goal {
    display: flex;
    align-items: center;
    gap: var(--space-5);
  }

  .count {
    font-size: 34px;
    font-weight: 800;
    line-height: 1;
  }

  .of {
    color: var(--text-2);
    font-size: 20px;
    font-weight: 700;
  }

  .goal-text {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .overline {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.01em;
    line-height: 1.2;
  }

  .status.reached {
    color: var(--success);
  }

  .goal-detail {
    color: var(--text-2);
    font-size: 15px;
  }

  .facts {
    display: grid;
    gap: var(--space-3);
    padding-top: var(--space-4);
    border-top: 1px solid var(--separator);
    font-size: 15px;
  }

  .facts li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .facts :global(.icon) {
    color: var(--accent-text);
  }

  .flame {
    display: inline-flex;
    flex: none;
  }

  /* Da spenta divampa e si assesta, dopo che l'anello si è chiuso. */
  .lit :global(.icon) {
    transform-origin: 50% 90%;
    animation: ignite 700ms var(--ease-out) var(--duration-draw) backwards;
  }

  @keyframes ignite {
    from {
      color: var(--text-3);
      transform: scale(0.8);
    }

    35% {
      color: var(--warning);
      transform: scale(1.5) rotate(-8deg);
    }

    60% {
      transform: scale(1.1) rotate(6deg);
    }

    80% {
      transform: scale(1.2) rotate(-3deg);
    }
  }

  strong {
    font-weight: 750;
  }

  strong.figure {
    font-size: 17px;
  }
</style>
