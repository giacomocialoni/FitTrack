<script lang="ts">
  import { countCompletedSets, countPlannedSets } from "../domain/sessions";
  import { elapsedSeconds, restState, sessionProgress, setTimerState } from "../domain/timers";
  import type { Session } from "../domain/types";
  import { clock } from "../state/clock.svelte";
  import { router } from "../state/router.svelte";
  import CategoryIcon from "../ui/CategoryIcon.svelte";
  import { formatClock } from "../ui/format";
  import Icon from "../ui/Icon.svelte";

  interface Props {
    session: Session;
  }

  let { session }: Props = $props();

  const now = $derived(clock.now);
  const rest = $derived(restState(session, now));
  const timer = $derived(setTimerState(session, now));
  const elapsed = $derived(elapsedSeconds(session, now));
  const paused = $derived(session.status === "paused");
  const done = $derived(countCompletedSets(session));
  const total = $derived(countPlannedSets(session));

  const statusText = $derived(
    paused
      ? "In pausa"
      : timer.kind !== "none"
        ? `Serie ${timer.setIndex + 1} a tempo`
        : rest.kind === "finished"
          ? "Recupero finito"
          : rest.kind === "running"
            ? "Recupero"
            : "In corso",
  );
  // Linea in basso: quanto resta del recupero, oppure quanto è passato della serie a tempo.
  const track = $derived(sessionProgress(session, now));
  // Niente secondi nel nome letto da VoiceOver: cambierebbe di continuo.
  const accessibleName = $derived(
    `Allenamento in corso: ${session.planName}. ${statusText}, ${done} serie su ${total}. Apri l'allenamento`,
  );
</script>

<a
  class="dock"
  class:paused
  class:rest-finished={rest.kind === "finished"}
  href="#/session"
  aria-label={accessibleName}
  onclick={(event) => {
    event.preventDefault();
    router.navigate({ name: "session" });
  }}
>
  <span class="badge">
    {#if paused}
      <Icon name="pause-fill" />
    {:else}
      <CategoryIcon category={session.planCategory} size={28} />
    {/if}
  </span>
  <span class="text">
    <span class="name">{session.planName}</span>
    <span class="meta">
      <span class="status">{statusText}</span>
      <span aria-hidden="true">·</span>
      <span class="num">{done}/{total} serie</span>
    </span>
  </span>
  <span class="time num" class:over={timer.kind !== "none" && timer.overtimeSeconds > 0}>
    {#if timer.kind !== "none"}
      {timer.remainingSeconds > 0 ? formatClock(timer.remainingSeconds) : `+${formatClock(timer.overtimeSeconds)}`}
    {:else if rest.kind === "running" || rest.kind === "paused"}
      {formatClock(rest.remainingSeconds)}
    {:else}
      {formatClock(elapsed)}
    {/if}
  </span>
  {#if track !== null}
    <span class="rest-track" aria-hidden="true">
      <span class="rest-fill" style:transform="scaleX({track})"></span>
    </span>
  {/if}
</a>

<style>
  .dock {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    max-width: var(--tabbar-max);
    height: var(--dock-height);
    margin: 0 auto;
    padding: 0 var(--space-5) 0 10px;
    overflow: hidden;
    border-radius: var(--radius-xl);
    background: var(--raised);
    box-shadow:
      0 0 0 1px var(--separator),
      var(--shadow-float);
    color: var(--text);
    transition: transform var(--duration-fast) var(--ease-out);
    /* Sale dal basso quando si lascia la schermata dell'allenamento. */
    animation: emerge var(--duration-spring) var(--ease-spring) backwards;
  }

  @keyframes emerge {
    from {
      opacity: 0;
      transform: translateY(32px);
    }
  }

  .dock:active {
    transform: scale(0.98);
  }

  .badge {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: var(--radius-full);
    background: var(--accent);
    color: var(--on-accent);
    font-size: 22px;
  }

  .paused .badge {
    background: var(--fill-strong);
    color: var(--text);
  }

  .text {
    display: grid;
    flex: 1;
    min-width: 0;
  }

  .name {
    overflow: hidden;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta {
    display: flex;
    gap: 5px;
    overflow: hidden;
    color: var(--text-2);
    font-size: 13px;
    line-height: 1.3;
    white-space: nowrap;
  }

  .rest-finished .status {
    color: var(--accent-text);
    font-weight: 700;
  }

  .time {
    flex: none;
    font-size: 24px;
    font-weight: 750;
  }

  .paused .time {
    color: var(--text-2);
  }

  .time.over {
    color: var(--success);
  }

  /* Staccata dal bordo, così gli angoli tondi non ne tagliano le estremità. */
  .rest-track {
    position: absolute;
    right: var(--space-6);
    bottom: 5px;
    left: var(--space-6);
    height: 3px;
    overflow: hidden;
    border-radius: var(--radius-full);
    background: var(--ring-track);
  }

  .rest-fill {
    display: block;
    height: 100%;
    background: var(--accent);
    transform-origin: left;
    transition: transform 250ms linear;
  }
</style>
