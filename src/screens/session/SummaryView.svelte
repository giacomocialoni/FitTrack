<script lang="ts">
  import type { WorkoutSummary } from "../../lib/domain/workout";
  import { router } from "../../lib/state/router.svelte";
  import { statsView } from "../../lib/state/stats-view.svelte";
  import { workout } from "../../lib/state/workout.svelte";
  import Alert from "../../lib/ui/Alert.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import CountUp from "../../lib/ui/CountUp.svelte";
  import { describeRecord } from "../../lib/ui/describe";
  import { formatKg, formatLongDate, formatPercent, formatWorkoutDuration } from "../../lib/ui/format";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import Ring from "../../lib/ui/Ring.svelte";
  import Sparks from "../../lib/ui/Sparks.svelte";
  import SavePlanSheet from "./SavePlanSheet.svelte";

  interface Props {
    summary: WorkoutSummary;
  }

  let { summary }: Props = $props();

  const session = $derived(summary.session);
  const percent = $derived(session.completionPercent ?? 0);
  const completed = $derived(session.status === "completed");
  /** I traguardi da festeggiare: allenamento al 100% o almeno un record (§6.6). */
  const celebrate = $derived(percent >= 100 || summary.records.length > 0);
  const exerciseNotes = $derived(session.exercises.filter((exercise) => exercise.note.trim() !== ""));
  let saveOpen = $state(false);
  const ringSize = 156;

  function close(): void {
    workout.closeSummary();
    router.back();
  }
</script>

<div class="summary cascade">
  <header class="top">
    <span></span>
    <p class="top-title">Riepilogo</p>
    <IconButton icon="x" label="Chiudi il riepilogo" variant="filled" onclick={close} />
  </header>

  <section class="hero">
    <Ring value={percent / 100} label="Completato al {percent}%" size={ringSize} tone={completed ? "success" : "accent"} draw>
      <span class="percent num"><CountUp value={percent} format={formatPercent} /></span>
      {#if celebrate}<Sparks radius={ringSize / 2} />{/if}
    </Ring>
    <h1>{completed ? "Allenamento completato" : "Allenamento parziale"}</h1>
    <p class="plan">
      <CategoryIcon category={session.planCategory} size={18} />
      {session.planName} · {formatLongDate(new Date(session.startedAt))}
    </p>
  </section>

  <dl class="stats">
    <div>
      <dt>Durata</dt>
      <dd class="num"><CountUp value={session.elapsedSeconds} format={formatWorkoutDuration} /></dd>
    </div>
    <div>
      <dt>Serie</dt>
      <dd class="num"><CountUp value={summary.completedSets} format={(count) => `${count} di ${summary.plannedSets}`} /></dd>
    </div>
    <div>
      <dt>Volume</dt>
      <dd class="num"><CountUp value={summary.volumeKg} format={formatKg} /></dd>
    </div>
  </dl>

  {#if summary.records.length > 0}
    <List title="Nuovi record" cascade>
      {#each summary.records as record (record.exerciseId)}
        <ListRow icon="trophy" iconTone="warning" title={record.exerciseName} subtitle={describeRecord(record)} />
      {/each}
    </List>
  {/if}

  {#if session.note || exerciseNotes.length > 0}
    <section class="notes" aria-labelledby="notes-title">
      <h2 id="notes-title" class="section-title">Note</h2>
      <div class="notes-card">
        {#if session.note}<p class="note">{session.note}</p>{/if}
        {#each exerciseNotes as exercise (exercise.id)}
          <p class="note"><strong>{exercise.exerciseName}:</strong> {exercise.note}</p>
        {/each}
      </div>
    </section>
  {/if}

  {#if session.planId === null}
    {#if workout.savedPlan}
      <Alert tone="success" title="Scheda salvata">«{workout.savedPlan.name}» è tra le tue schede.</Alert>
    {:else}
      <Button variant="secondary" size="lg" full icon="list-plus" onclick={() => (saveOpen = true)}>
        Salva come scheda
      </Button>
    {/if}
  {/if}

  <div class="actions">
    <Button size="lg" full onclick={close}>Fatto</Button>
    <Button
      variant="plain"
      full
      onclick={() => {
        workout.closeSummary();
        statsView.section = "history";
        router.navigate({ name: "stats" });
      }}
    >
      Vai allo storico in Stats
    </Button>
  </div>
</div>

{#if session.planId === null}
  <SavePlanSheet bind:open={saveOpen} {session} />
{/if}

<style>
  .summary {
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

  .hero {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    text-align: center;
  }

  .percent {
    font-size: 40px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  h1 {
    margin-top: var(--space-2);
    font-size: 28px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .plan {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--text-2);
    font-size: 15px;
  }

  .stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .stats div {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--card);
  }

  dt {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
  }

  dd {
    font-size: 17px;
    font-weight: 750;
  }

  /* I record entrano uno alla volta mentre l'anello si chiude, ognuno con il trofeo che rimbalza. */
  .summary :global(.list.cascade) {
    --cascade-skip: 7;
    --cascade-gap: 2;
  }

  .summary :global(.list.cascade .badge) {
    animation: trophy var(--duration-spring) var(--ease-spring) calc(var(--cascade-delay) + 2 * var(--stagger)) backwards;
  }

  @keyframes trophy {
    from {
      transform: scale(0.3) rotate(-20deg);
    }
  }

  .notes {
    display: grid;
    gap: var(--space-2);
  }

  .section-title {
    padding: 0 var(--space-4);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .notes-card {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .note {
    font-size: 15px;
    line-height: 1.45;
    white-space: pre-line;
  }

  .actions {
    display: grid;
    gap: var(--space-2);
  }
</style>
