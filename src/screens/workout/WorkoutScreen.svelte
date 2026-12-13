<script lang="ts">
  import {
    countPlanSets,
    estimatePlanMinutes,
    lastSessionTimeByPlan,
    plansBySuggestion,
  } from "../../lib/domain/plans";
  import type { Plan } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { router } from "../../lib/state/router.svelte";
  import { workout } from "../../lib/state/workout.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import { confirm } from "../../lib/ui/confirm.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { formatCount, formatShortDate } from "../../lib/ui/format";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SettingsButton from "../SettingsButton.svelte";
  import PlanStartSheet from "./PlanStartSheet.svelte";

  const plans = $derived(app.data.plans);
  const suggestedId = $derived(plansBySuggestion(plans, app.data.sessions)[0]?.id ?? null);
  const lastByPlan = $derived(lastSessionTimeByPlan(app.data.sessions));

  let sheetPlan = $state.raw<Plan | null>(null);
  let sheetOpen = $state(false);

  function subtitle(plan: Plan): string {
    const last = lastByPlan.get(plan.id);
    const when = last === undefined ? "mai fatta" : `ultima ${formatShortDate(new Date(last))}`;
    if (plan.exercises.length === 0) {
      return "Nessun esercizio";
    }
    const details = `${formatCount(plan.exercises.length, "esercizio", "esercizi")} · ${countPlanSets(plan)} serie · circa ${estimatePlanMinutes(plan)} min · ${when}`;
    return plan.id === suggestedId ? `Consigliata · ${details}` : details;
  }

  function openPlan(plan: Plan): void {
    sheetPlan = plan;
    sheetOpen = true;
  }

  /** Un solo allenamento alla volta (§6.6): se ce n'è uno, si propone di riprenderlo. */
  async function startFree(): Promise<void> {
    const active = app.data.activeSession;
    if (active) {
      const resume = await confirm({
        title: "C'è già un allenamento in corso",
        message: `${active.planName}: riprendilo da dove eri rimasto. Per iniziarne un altro, prima terminalo o scartalo.`,
        confirmLabel: "Riprendi l'allenamento",
        cancelLabel: "Non ora",
      });
      if (resume) {
        router.navigate({ name: "session" });
      }
      return;
    }
    if ((await workout.startFree()) === "started") {
      router.navigate({ name: "session" });
    }
  }
</script>

<ScreenHeader title="Workout">
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page">
  <List title="Inizia">
    <ListRow
      icon="plus"
      iconTone="accent"
      title="Allenamento libero"
      subtitle="Scegli gli esercizi mentre ti alleni"
      chevron
      onclick={startFree}
    />
  </List>

  {#if plans.length > 0}
    <List title="Schede" footer="Creazione e modifica delle schede, e catalogo degli esercizi, arrivano nella fase 4.">
      {#each plans as plan (plan.id)}
        <ListRow
          title={plan.name}
          subtitle={subtitle(plan)}
          chevron
          onclick={() => openPlan(plan)}
        >
          {#snippet leading()}
            <span class="category" class:suggested={plan.id === suggestedId}>
              <CategoryIcon category={plan.category} size={22} />
            </span>
          {/snippet}
        </ListRow>
      {/each}
    </List>
  {:else}
    <Card>
      <EmptyState icon="list-checks" title="Ancora nessuna scheda">
        Inizia un allenamento libero: alla fine puoi salvarlo come scheda. L'editor delle schede arriva nella fase 4.
      </EmptyState>
    </Card>
  {/if}
</div>

<PlanStartSheet bind:open={sheetOpen} plan={sheetPlan} />

<style>
  .category {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .category.suggested {
    background: var(--accent);
    color: var(--on-accent);
  }
</style>
