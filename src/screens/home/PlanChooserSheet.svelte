<script lang="ts">
  import { estimatePlanMinutes, lastSessionTimeByPlan, plansBySuggestion } from "../../lib/domain/plans";
  import type { Plan } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import { formatShortDate, joinParts } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import Tag from "../../lib/ui/Tag.svelte";
  import { startPlanWorkout } from "../workout/start";

  interface Props {
    open: boolean;
  }

  let { open = $bindable(false) }: Props = $props();

  // Nell'ordine scelto dall'utente: è quello in cui le schede si ritrovano anche in Workout.
  const plans = $derived(app.data.plans);
  const suggestedId = $derived(plansBySuggestion(plans, app.data.sessions)[0]?.id ?? null);
  const lastByPlan = $derived(lastSessionTimeByPlan(app.data.sessions));
  let starting = $state(false);

  function subtitle(plan: Plan): string {
    if (plan.exercises.length === 0) {
      return "Nessun esercizio: aggiungili in Workout";
    }
    const last = lastByPlan.get(plan.id);
    return joinParts([
      countLabel(plan.exercises.length, "esercizio", "esercizi"),
      `circa ${estimatePlanMinutes(plan)} min`,
      last === undefined ? "mai fatta" : `ultima ${formatShortDate(new Date(last))}`,
    ]);
  }

  async function start(plan: Plan): Promise<void> {
    starting = true;
    const started = await startPlanWorkout(plan);
    starting = false;
    if (started) {
      open = false;
    }
  }
</script>

<Sheet bind:open title="Scegli la scheda" description="L'allenamento parte subito con la scheda che tocchi.">
  <List>
    {#each plans as plan (plan.id)}
      <ListRow
        title={plan.name}
        subtitle={subtitle(plan)}
        disabled={starting || plan.exercises.length === 0}
        onclick={() => start(plan)}
      >
        {#snippet leading()}
          <CategoryIcon category={plan.category} size={30} tile />
        {/snippet}
        {#snippet details()}
          <!-- Come in Workout: la scheda consigliata è la «Prossima». -->
          {#if plan.id === suggestedId}<Tag tone="accent">Prossima</Tag>{/if}
        {/snippet}
        {#snippet trailing()}
          {#if plan.exercises.length > 0}
            <span class="start" aria-hidden="true"><Icon name="play-fill" size={18} /></span>
          {/if}
        {/snippet}
      </ListRow>
    {/each}
  </List>
</Sheet>

<style>
  .start {
    display: inline-flex;
    color: var(--accent-text);
  }
</style>
