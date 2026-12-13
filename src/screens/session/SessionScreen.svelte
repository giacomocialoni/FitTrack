<script lang="ts">
  import { countCompletedSets, countPlannedSets } from "../../lib/domain/sessions";
  import { elapsedSeconds, restFraction, restState } from "../../lib/domain/timers";
  import { app } from "../../lib/state/app.svelte";
  import { clock } from "../../lib/state/clock.svelte";
  import { router } from "../../lib/state/router.svelte";
  import Alert from "../../lib/ui/Alert.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { formatClock } from "../../lib/ui/format";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Ring from "../../lib/ui/Ring.svelte";

  const session = $derived(app.data.activeSession);
  const now = $derived(clock.now);
  const rest = $derived(session ? restState(session, now) : null);
</script>

<div class="session">
  <header class="top">
    <IconButton icon="caret-down" label="Riduci l'allenamento" variant="filled" onclick={() => router.back()} />
    <p class="top-title">Allenamento</p>
    <span class="spacer"></span>
  </header>

  {#if session}
    <section class="summary">
      <CategoryIcon category={session.planCategory} size={28} tile />
      <h1>{session.planName}</h1>
      <p class="status">
        {session.status === "paused" ? "In pausa" : "In corso"} · {countCompletedSets(session)}/{countPlannedSets(session)} serie
      </p>
      <p class="elapsed num" aria-label="Tempo trascorso">{formatClock(elapsedSeconds(session, now))}</p>
      {#if rest && (rest.kind === "running" || rest.kind === "paused")}
        <Ring value={restFraction(rest)} label="Recupero: mancano {rest.remainingSeconds} secondi" size={168}>
          <span class="rest-label">Recupero</span>
          <span class="rest-time num">{formatClock(rest.remainingSeconds)}</span>
        </Ring>
      {:else if rest?.kind === "finished"}
        <p class="rest-finished">Recupero finito</p>
      {/if}
    </section>
    <Alert tone="info">La schermata completa dell'allenamento arriva nella fase 3.</Alert>
  {:else}
    <EmptyState icon="barbell" title="Nessun allenamento in corso" level={1}>
      Puoi iniziarne uno da Home o da Workout.
      {#snippet actions()}
        <Button size="lg" full onclick={() => router.navigate({ name: "home" })}>Vai alla Home</Button>
      {/snippet}
    </EmptyState>
  {/if}
</div>

<style>
  .session {
    display: grid;
    align-content: start;
    gap: var(--space-6);
    max-width: var(--content-max);
    min-height: 100dvh;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + var(--space-2)) var(--page-padding)
      calc(env(safe-area-inset-bottom) + var(--space-6));
  }

  .top {
    display: grid;
    grid-template-columns: var(--touch) 1fr var(--touch);
    align-items: center;
  }

  .top-title {
    color: var(--text-2);
    font-size: 15px;
    font-weight: 700;
    text-align: center;
  }

  .summary {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    text-align: center;
  }

  h1 {
    font-size: 28px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .status {
    color: var(--text-2);
    font-size: 15px;
  }

  .elapsed {
    font-size: 64px;
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1;
  }

  .rest-label {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
  }

  .rest-time {
    font-size: 36px;
    font-weight: 800;
  }

  .rest-finished {
    color: var(--accent-text);
    font-size: 20px;
    font-weight: 800;
  }
</style>
