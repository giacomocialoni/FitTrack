<script lang="ts">
  import { getExercise } from "../../lib/domain/catalog";
  import { countPlanSets, estimatePlanMinutes, lastSessionTimeByPlan } from "../../lib/domain/plans";
  import { planCategoryLabels } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { planActions } from "../../lib/state/plan-actions";
  import { router } from "../../lib/state/router.svelte";
  import { workout } from "../../lib/state/workout.svelte";
  import Alert from "../../lib/ui/Alert.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { confirm } from "../../lib/ui/confirm.svelte";
  import { describePlanEntry, describeRest, describeSuggestion } from "../../lib/ui/describe";
  import { formatLongDate, joinParts } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";

  interface Props {
    open: boolean;
    planId: string | null;
  }

  let { open = $bindable(false), planId }: Props = $props();

  // Si legge sempre dall'archivio: il foglio segue la scheda anche dopo una modifica.
  const plan = $derived(planId === null ? undefined : app.data.plans.find((item) => item.id === planId));
  const active = $derived(app.data.activeSession);
  const lastTime = $derived(plan ? lastSessionTimeByPlan(app.data.sessions).get(plan.id) : undefined);
  const suggestions = $derived(plan ? planActions.suggestions(plan) : []);
  let busy = $state(false);

  // Scheda eliminata (o sparita con un'importazione): il foglio non ha più nulla da mostrare.
  $effect(() => {
    if (open && planId !== null && !plan) {
      open = false;
    }
  });

  const description = $derived(
    plan
      ? joinParts([
          planCategoryLabels[plan.category],
          countLabel(plan.exercises.length, "esercizio", "esercizi"),
          `${countPlanSets(plan)} serie`,
          `circa ${estimatePlanMinutes(plan)} min`,
        ])
      : undefined,
  );

  function exerciseName(exerciseId: string): string {
    return getExercise(exerciseId)?.name ?? exerciseId;
  }

  async function start(): Promise<void> {
    if (!plan) {
      return;
    }
    busy = true;
    const result = await workout.startFromPlan(plan);
    busy = false;
    if (result === "started") {
      open = false;
      router.navigate({ name: "session" });
    }
  }

  function resume(): void {
    open = false;
    router.navigate({ name: "session" });
  }

  async function apply(entryIds?: string[]): Promise<void> {
    if (plan) {
      busy = true;
      await planActions.applySuggestions(plan.id, entryIds);
      busy = false;
    }
  }

  function edit(): void {
    if (plan) {
      open = false;
      router.navigate({ name: "plan-editor", planId: plan.id });
    }
  }

  async function duplicate(): Promise<void> {
    if (!plan) {
      return;
    }
    const copy = await planActions.duplicate(plan.id, (created) =>
      router.navigate({ name: "plan-editor", planId: created.id }),
    );
    if (copy) {
      open = false;
    }
  }

  async function remove(): Promise<void> {
    if (!plan) {
      return;
    }
    const confirmed = await confirm({
      title: `Eliminare «${plan.name}»?`,
      message: "Gli allenamenti già fatti con questa scheda restano nello storico.",
      confirmLabel: "Elimina la scheda",
      destructive: true,
    });
    if (confirmed) {
      await planActions.remove(plan.id);
    }
  }
</script>

<Sheet bind:open title={plan?.name ?? "Scheda"} {description}>
  {#if plan}
    <div class="content">
      {#if plan.description}<p class="text">{plan.description}</p>{/if}
      <p class="last">
        {lastTime === undefined ? "Mai fatta finora" : `Ultima volta: ${formatLongDate(new Date(lastTime))}`}
      </p>

      {#if suggestions.length > 0}
        <section class="progression" aria-labelledby="progression-title">
          <h3 id="progression-title"><Icon name="trend-up" /> Progressione</h3>
          <p class="hint">L'ultima volta hai completato tutte le serie: puoi alzare l'obiettivo.</p>
          <ul>
            {#each suggestions as item (item.entryId)}
              {@const entry = plan.exercises.find((candidate) => candidate.id === item.entryId)}
              {#if entry}
                <li>
                  <span class="entry">
                    <span class="name">{exerciseName(entry.exerciseId)}</span>
                    <span class="meta">{describeSuggestion(entry, item.suggestion)}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    aria-label={`Applica a ${exerciseName(entry.exerciseId)}: ${describeSuggestion(entry, item.suggestion)}`}
                    onclick={() => apply([item.entryId])}
                  >
                    Applica
                  </Button>
                </li>
              {/if}
            {/each}
          </ul>
          {#if suggestions.length > 1}
            <Button variant="secondary" full disabled={busy} onclick={() => apply()}>
              Applica tutti e {suggestions.length}
            </Button>
          {/if}
        </section>
      {/if}

      {#if plan.exercises.length === 0}
        <Alert tone="info">Questa scheda non ha esercizi: aggiungili con «Modifica la scheda» per poterla avviare.</Alert>
      {:else}
        <ol class="exercises" aria-label="Esercizi">
          {#each plan.exercises as entry, index (entry.id)}
            <li>
              <span class="number">{index + 1}</span>
              <span class="entry">
                <span class="name">{exerciseName(entry.exerciseId)}</span>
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

      <List>
        <ListRow icon="pencil-simple" title="Modifica la scheda" chevron onclick={edit} />
        <ListRow icon="copy" title="Duplica" subtitle="Una copia da cambiare senza toccare questa" onclick={duplicate} />
        <ListRow icon="trash" title="Elimina la scheda" destructive onclick={remove} />
      </List>
    </div>
  {/if}
  {#snippet actions()}
    {#if active}
      <Button size="lg" full icon="play-fill" onclick={resume}>Riprendi l'allenamento</Button>
    {:else}
      <Button size="lg" full icon="play-fill" disabled={!plan || plan.exercises.length === 0 || busy} onclick={start}>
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

  .progression {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-lg);
    background: var(--accent-soft);
  }

  .progression h3 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--accent-text);
    font-size: 17px;
    font-weight: 700;
  }

  .hint {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.4;
  }

  .progression ul {
    display: grid;
    gap: var(--space-2);
  }

  .progression li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--card);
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
