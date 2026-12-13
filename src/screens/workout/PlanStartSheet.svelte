<script lang="ts">
  import { getExercise } from "../../lib/domain/catalog";
  import { countPlanSets, estimatePlanMinutes, lastSessionTimeByPlan } from "../../lib/domain/plans";
  import { type Plan, planCategoryLabels } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { router } from "../../lib/state/router.svelte";
  import { workout } from "../../lib/state/workout.svelte";
  import Alert from "../../lib/ui/Alert.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { describePlanEntry, describeRest } from "../../lib/ui/describe";
  import { formatCount, formatLongDate } from "../../lib/ui/format";
  import Sheet from "../../lib/ui/Sheet.svelte";

  interface Props {
    open: boolean;
    plan: Plan | null;
  }

  let { open = $bindable(false), plan }: Props = $props();

  const active = $derived(app.data.activeSession);
  const lastTime = $derived(plan ? lastSessionTimeByPlan(app.data.sessions).get(plan.id) : undefined);
  let starting = $state(false);

  const description = $derived(
    plan
      ? `${planCategoryLabels[plan.category]} · ${formatCount(plan.exercises.length, "esercizio", "esercizi")} · ${countPlanSets(plan)} serie · circa ${estimatePlanMinutes(plan)} min`
      : undefined,
  );

  async function start(): Promise<void> {
    if (!plan) {
      return;
    }
    starting = true;
    const result = await workout.startFromPlan(plan);
    starting = false;
    if (result === "started") {
      open = false;
      router.navigate({ name: "session" });
    }
  }

  function resume(): void {
    open = false;
    router.navigate({ name: "session" });
  }
</script>

<Sheet bind:open title={plan?.name ?? "Scheda"} {description}>
  {#if plan}
    <div class="content">
      {#if plan.description}<p class="text">{plan.description}</p>{/if}
      <p class="last">
        {lastTime === undefined ? "Mai fatta finora" : `Ultima volta: ${formatLongDate(new Date(lastTime))}`}
      </p>

      {#if plan.exercises.length === 0}
        <Alert tone="info">Questa scheda non ha esercizi: aggiungili dall'editor delle schede per poterla avviare.</Alert>
      {:else}
        <ol class="exercises">
          {#each plan.exercises as entry, index (entry.id)}
            <li>
              <span class="number">{index + 1}</span>
              <span class="entry">
                <span class="name">{getExercise(entry.exerciseId)?.name ?? entry.exerciseId}</span>
                <span class="meta">{describePlanEntry(entry)} · {describeRest(entry.restSeconds)}</span>
              </span>
            </li>
          {/each}
        </ol>
      {/if}

      {#if active}
        <Alert tone="info" title="C'è già un allenamento in corso">
          {active.planName}: riprendilo da dove eri rimasto. Per iniziarne un altro, prima terminalo o scartalo.
        </Alert>
      {/if}
    </div>
  {/if}
  {#snippet actions()}
    {#if active}
      <Button size="lg" full icon="play-fill" onclick={resume}>Riprendi l'allenamento</Button>
    {:else}
      <Button size="lg" full icon="play-fill" disabled={!plan || plan.exercises.length === 0 || starting} onclick={start}>
        Inizia l'allenamento
      </Button>
    {/if}
  {/snippet}
</Sheet>

<style>
  .content {
    display: grid;
    gap: var(--space-4);
  }

  .text {
    font-size: 16px;
    line-height: 1.45;
  }

  .last {
    color: var(--text-2);
    font-size: 14px;
  }

  .exercises {
    display: grid;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .exercises li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 56px;
    padding: var(--space-2) var(--space-4);
  }

  .exercises li + li {
    border-top: 1px solid var(--separator);
  }

  .number {
    display: grid;
    flex: none;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-full);
    background: var(--fill);
    font-size: 14px;
    font-weight: 700;
  }

  .entry {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .name {
    font-size: 16px;
    font-weight: 600;
  }

  .meta {
    color: var(--text-2);
    font-size: 14px;
  }
</style>
