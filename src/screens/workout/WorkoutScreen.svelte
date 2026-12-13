<script lang="ts">
  import { exerciseCatalog } from "../../lib/domain/catalog";
  import {
    countPlanSets,
    estimatePlanMinutes,
    lastSessionTimeByPlan,
    plansBySuggestion,
  } from "../../lib/domain/plans";
  import { planProgressionSuggestions } from "../../lib/domain/progression";
  import type { Plan } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { planActions } from "../../lib/state/plan-actions";
  import { router } from "../../lib/state/router.svelte";
  import { workout } from "../../lib/state/workout.svelte";
  import Alert from "../../lib/ui/Alert.svelte";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import { confirm } from "../../lib/ui/confirm.svelte";
  import { formatShortDate, joinParts } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SettingsButton from "../SettingsButton.svelte";
  import PlanSheet from "./PlanSheet.svelte";

  const plans = $derived(app.data.plans);
  const suggestedId = $derived(plansBySuggestion(plans, app.data.sessions)[0]?.id ?? null);
  const lastByPlan = $derived(lastSessionTimeByPlan(app.data.sessions));
  const suggestionCounts = $derived(
    new Map(plans.map((plan) => [plan.id, planProgressionSuggestions(plan, app.data.sessions).length])),
  );

  let sheetPlanId = $state<string | null>(null);
  let sheetOpen = $state(false);
  let fileInput = $state<HTMLInputElement>();
  let importError = $state<string | null>(null);
  let importing = $state(false);

  function subtitle(plan: Plan): string {
    if (plan.exercises.length === 0) {
      return "Nessun esercizio";
    }
    const last = lastByPlan.get(plan.id);
    const parts = [
      countLabel(plan.exercises.length, "esercizio", "esercizi"),
      `${countPlanSets(plan)} serie`,
      `circa ${estimatePlanMinutes(plan)} min`,
      last === undefined ? "mai fatta" : `ultima ${formatShortDate(new Date(last))}`,
    ];
    if (plan.id === suggestedId) {
      parts.unshift("Consigliata");
    }
    return joinParts(parts);
  }

  function openPlan(plan: Plan): void {
    sheetPlanId = plan.id;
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

  async function importFile(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Si svuota subito: scegliere di nuovo lo stesso file deve funzionare.
    input.value = "";
    if (!file) {
      return;
    }
    importing = true;
    try {
      const result = await planActions.importText(await file.text());
      importError = result.kind === "invalid" ? result.message : null;
    } catch {
      importError = "Non sono riuscito a leggere il file. Riprova, oppure scegline un altro.";
    } finally {
      importing = false;
    }
  }
</script>

<ScreenHeader title="Workout">
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page">
  <List title="Inizia">
    <ListRow
      icon="play"
      iconTone="accent"
      title="Allenamento libero"
      subtitle="Scegli gli esercizi mentre ti alleni"
      chevron
      onclick={startFree}
    />
  </List>

  <List
    title="Schede"
    footer={plans.length === 0
      ? "Ancora nessuna scheda: creane una, oppure salva come scheda un allenamento libero."
      : undefined}
  >
    {#each plans as plan (plan.id)}
      {@const progress = suggestionCounts.get(plan.id) ?? 0}
      <ListRow title={plan.name} subtitle={subtitle(plan)} chevron onclick={() => openPlan(plan)}>
        {#snippet leading()}
          <span class="category" class:suggested={plan.id === suggestedId}>
            <CategoryIcon category={plan.category} size={22} />
          </span>
        {/snippet}
        {#snippet trailing()}
          {#if progress > 0}
            <span class="progress" title="Progressione suggerita">
              <Icon name="trend-up" />
              <span class="visually-hidden">
                {progress === 1 ? "Un suggerimento di progressione" : `${progress} suggerimenti di progressione`}
              </span>
            </span>
          {/if}
        {/snippet}
      </ListRow>
    {/each}
    <ListRow
      icon="plus"
      iconTone="accent"
      title="Nuova scheda"
      chevron
      onclick={() => router.navigate({ name: "plan-editor", planId: null })}
    />
  </List>

  <List title="Esercizi">
    <ListRow
      icon="books"
      title="Catalogo degli esercizi"
      subtitle="Immagini, tecnica ed errori comuni"
      value={String(exerciseCatalog.length)}
      chevron
      onclick={() => router.navigate({ name: "exercises" })}
    />
  </List>

  <List
    title="File"
    footer="Per farti preparare una scheda da un'AI: esporta il catalogo, daglielo con i tuoi obiettivi e importa il file che ti restituisce."
  >
    <ListRow
      icon="tray-arrow-down"
      title={importing ? "Importazione in corso…" : "Importa schede"}
      subtitle="Da un file di schede o da un backup, anche della v1"
      disabled={importing}
      onclick={() => fileInput?.click()}
    />
    <ListRow
      icon="export"
      title="Esporta le schede"
      subtitle={plans.length === 0 ? "Ancora nessuna scheda da esportare" : `${countLabel(plans.length, "scheda", "schede")} in un file`}
      disabled={plans.length === 0}
      onclick={() => planActions.exportPlans()}
    />
    <ListRow
      icon="sparkle"
      title="Esporta il catalogo per l'AI"
      subtitle="Esercizi, limiti e un esempio da seguire"
      onclick={() => planActions.exportCatalog()}
    />
  </List>

  {#if importError}
    <Alert tone="danger" title="File non importato" live ondismiss={() => (importError = null)}>{importError}</Alert>
  {/if}

  <input
    bind:this={fileInput}
    class="visually-hidden"
    type="file"
    accept=".json,application/json"
    tabindex="-1"
    aria-hidden="true"
    onchange={importFile}
  />
</div>

<PlanSheet bind:open={sheetOpen} planId={sheetPlanId} />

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

  .progress {
    display: grid;
    flex: none;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-full);
    background: color-mix(in srgb, var(--success) 16%, transparent);
    color: var(--success);
    font-size: 16px;
  }
</style>
