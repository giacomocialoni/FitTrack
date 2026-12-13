<script lang="ts">
  import { countCompletedSets, countPlannedSets } from "../../lib/domain/sessions";
  import { elapsedSeconds } from "../../lib/domain/timers";
  import type { Session } from "../../lib/domain/types";
  import { clock } from "../../lib/state/clock.svelte";
  import { router } from "../../lib/state/router.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import { formatClock } from "../../lib/ui/format";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";

  interface Props {
    session: Session;
  }

  let { session }: Props = $props();

  const titleId = $props.id();
  const paused = $derived(session.status === "paused");
  const elapsed = $derived(elapsedSeconds(session, clock.now));
  const done = $derived(countCompletedSets(session));
  const total = $derived(countPlannedSets(session));
</script>

<section class="active" aria-labelledby={titleId}>
  <h2 id={titleId} class="overline">
    <span class="dot" class:paused aria-hidden="true"></span>
    {paused ? "Allenamento in pausa" : "Allenamento in corso"}
  </h2>
  <div class="plan">
    <CategoryIcon category={session.planCategory} size={28} tile />
    <div class="plan-text">
      <p class="name">{session.planName}</p>
      <p class="meta">{done} di {total} serie completate</p>
    </div>
    <p class="elapsed num" aria-label="Tempo trascorso">{formatClock(elapsed)}</p>
  </div>
  <ProgressBar value={total === 0 ? 0 : done / total} label="Serie completate" valueText="{done} su {total}" />
  <Button size="lg" full icon="play-fill" onclick={() => router.navigate({ name: "session" })}>
    Riprendi l'allenamento
  </Button>
</section>

<style>
  .active {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5);
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .overline {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--accent-text);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: var(--radius-full);
    background: var(--accent);
    animation: pulse 1.6s ease-in-out infinite;
  }

  .dot.paused {
    background: var(--text-2);
    animation: none;
  }

  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }

  .plan {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  .plan-text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .name {
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.01em;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .meta {
    color: var(--text-2);
    font-size: 15px;
  }

  .elapsed {
    font-size: 26px;
    font-weight: 800;
  }
</style>
