<script lang="ts">
  import { tick, untrack } from "svelte";
  import { getExercise } from "../../lib/domain/catalog";
  import {
    addPlanExercises,
    createEmptyPlan,
    hasIssues,
    movePlanExercise,
    type PlanExerciseChanges,
    type PlanIssues,
    planIssues,
    removePlanExercise,
    updatePlanExercise,
  } from "../../lib/domain/plan-editor";
  import { countPlanSets, estimatePlanMinutes } from "../../lib/domain/plans";
  import { limits, type Plan, planCategories, planCategoryLabels } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { planActions } from "../../lib/state/plan-actions";
  import { router } from "../../lib/state/router.svelte";
  import Alert from "../../lib/ui/Alert.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Chip from "../../lib/ui/Chip.svelte";
  import { confirm } from "../../lib/ui/confirm.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { showToast } from "../../lib/ui/toast.svelte";
  import ExerciseDetailSheet from "../exercises/ExerciseDetailSheet.svelte";
  import ExercisePickerSheet from "../exercises/ExercisePickerSheet.svelte";
  import PlanEntrySheet from "./PlanEntrySheet.svelte";
  import PlanExerciseList from "./PlanExerciseList.svelte";

  interface Props {
    /** null: scheda nuova. */
    planId: string | null;
  }

  let { planId }: Props = $props();

  // La scheda si legge una volta sola: le modifiche restano una bozza finché non si salva.
  const isNew = untrack(() => planId === null);
  const found = untrack(() => (planId === null ? null : (app.data.plans.find((plan) => plan.id === planId) ?? null)));
  const missing = !isNew && found === null;
  const start: Plan = found ?? createEmptyPlan();
  const startText = JSON.stringify(start);

  let draft = $state.raw<Plan>(start);
  const dirty = $derived(JSON.stringify(draft) !== startText);

  /** Gli errori compaiono dopo il primo tentativo di salvare, poi si aggiornano mentre si corregge. */
  let checked = $state(false);
  const issues = $derived<PlanIssues>(checked ? planIssues(draft) : {});
  let saveError = $state<string | null>(null);
  let saving = $state(false);
  let exercisesSection = $state<HTMLElement>();

  let pickerOpen = $state(false);
  let entryOpen = $state(false);
  let entryId = $state<string | null>(null);
  let detailOpen = $state(false);
  let detailId = $state<string | null>(null);
  /** Da fare quando il foglio dell'esercizio ha finito di chiudersi (un foglio alla volta). */
  let afterEntryClose: (() => void) | null = null;

  const entryIndex = $derived(entryId === null ? -1 : draft.exercises.findIndex((item) => item.id === entryId));
  const entry = $derived(draft.exercises[entryIndex] ?? null);
  const excluded = $derived(new Set(draft.exercises.map((item) => item.exerciseId)));
  const summary = $derived(
    draft.exercises.length === 0
      ? null
      : `${countLabel(draft.exercises.length, "esercizio", "esercizi")} · ${countPlanSets(draft)} serie · circa ${estimatePlanMinutes(draft)} min`,
  );

  function exerciseName(exerciseId: string): string {
    return getExercise(exerciseId)?.name ?? exerciseId;
  }

  function openEntry(id: string): void {
    entryId = id;
    entryOpen = true;
  }

  function change(changes: PlanExerciseChanges): void {
    if (entryId !== null) {
      draft = updatePlanExercise(draft, entryId, changes);
    }
  }

  function move(id: string, toIndex: number): void {
    draft = movePlanExercise(draft, id, toIndex);
  }

  function add(exerciseIds: string[]): void {
    draft = addPlanExercises(draft, exerciseIds, app.data.sessions);
  }

  function removeEntry(): void {
    if (!entry) {
      return;
    }
    const before = draft;
    const name = exerciseName(entry.exerciseId);
    draft = removePlanExercise(draft, entry.id);
    const after = draft;
    entryOpen = false;
    showToast(`Tolto dalla scheda: ${name}.`, {
      action: {
        label: "Annulla",
        run: () => {
          if (draft === after) {
            draft = before;
          }
        },
      },
    });
  }

  function showDetail(): void {
    if (!entry) {
      return;
    }
    const exerciseId = entry.exerciseId;
    afterEntryClose = () => {
      detailId = exerciseId;
      detailOpen = true;
    };
    entryOpen = false;
  }

  function entryClosed(): void {
    const next = afterEntryClose;
    afterEntryClose = null;
    next?.();
  }

  async function focusFirstIssue(found: PlanIssues): Promise<void> {
    await tick();
    if (found.name || found.description) {
      document.querySelector<HTMLElement>(".editor [aria-invalid='true']")?.focus();
    } else if (found.exercises) {
      exercisesSection?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  async function save(): Promise<void> {
    checked = true;
    saveError = null;
    const problems = planIssues(draft);
    if (hasIssues(problems)) {
      await focusFirstIssue(problems);
      return;
    }
    saving = true;
    const result = await planActions.save(draft);
    saving = false;
    if (result.kind === "saved") {
      router.back();
    } else if (result.kind === "invalid") {
      saveError = result.message ?? "Controlla i campi segnalati.";
    }
    // "failed": il salvataggio ha già mostrato il suo messaggio.
  }

  async function cancel(): Promise<void> {
    if (dirty) {
      const leave = await confirm({
        title: "Uscire senza salvare?",
        message: "Le modifiche a questa scheda andranno perse.",
        confirmLabel: "Esci senza salvare",
        cancelLabel: "Continua a modificare",
        destructive: true,
      });
      if (!leave) {
        return;
      }
    }
    router.back();
  }
</script>

<div class="editor">
  <header class="bar">
    <div class="bar-content">
      <button type="button" class="text-button" onclick={cancel}>Annulla</button>
      <h1 class="title">{isNew ? "Nuova scheda" : "Modifica scheda"}</h1>
      <button type="button" class="text-button save" disabled={saving || missing} onclick={save}>Salva</button>
    </div>
  </header>

  {#if missing}
    <div class="page">
      <EmptyState icon="list-checks" title="Scheda non trovata" level={2}>
        Forse è stata eliminata. Torna a Workout per sceglierne un'altra.
        {#snippet actions()}
          <Button onclick={() => router.back()}>Torna a Workout</Button>
        {/snippet}
      </EmptyState>
    </div>
  {:else}
    <div class="page">
      {#if saveError}
        <Alert tone="danger" title="La scheda non è stata salvata" live>{saveError}</Alert>
      {/if}

      <section class="details" aria-label="Dati della scheda">
        <TextField
          label="Nome"
          value={draft.name}
          placeholder="Per esempio: Spinta A"
          maxlength={limits.planName}
          error={issues.name}
          oninput={(name) => (draft = { ...draft, name })}
        />
        <TextField
          label="Descrizione (facoltativa)"
          value={draft.description}
          placeholder="Obiettivo, quando farla, cosa ricordare…"
          multiline
          rows={2}
          maxlength={limits.planDescription}
          error={issues.description}
          oninput={(description) => (draft = { ...draft, description })}
        />
        <div class="categories" role="group" aria-labelledby="category-label">
          <p id="category-label" class="label">Categoria</p>
          <div class="chips">
            {#each planCategories as item (item)}
              <Chip
                label={planCategoryLabels[item]}
                selected={draft.category === item}
                onclick={() => (draft = { ...draft, category: item })}
              />
            {/each}
          </div>
        </div>
      </section>

      <section class="exercises" aria-labelledby="exercises-title" bind:this={exercisesSection}>
        <div class="section-head">
          <h2 id="exercises-title" class="label">Esercizi</h2>
          {#if summary}<p class="summary">{summary}</p>{/if}
        </div>

        {#if draft.exercises.length === 0}
          <div class="empty" class:invalid={!!issues.exercises}>
            <EmptyState icon="list-plus" title="Ancora nessun esercizio" level={3}>
              Sceglili dal catalogo: anche più d'uno insieme, con i valori dell'ultima volta.
            </EmptyState>
          </div>
          {#if issues.exercises}<p class="error" role="alert">{issues.exercises}</p>{/if}
        {:else}
          <PlanExerciseList exercises={draft.exercises} onopen={openEntry} onmove={move} />
          <p class="hint">
            Tocca un esercizio per cambiarne i valori. Per cambiare l'ordine, trascina
            <span class="inline-icon"><Icon name="dots-six-vertical" /></span>.
          </p>
        {/if}

        <Button variant="secondary" full icon="list-plus" onclick={() => (pickerOpen = true)}>
          Aggiungi esercizi
        </Button>
      </section>
    </div>
  {/if}
</div>

<ExercisePickerSheet
  bind:open={pickerOpen}
  title="Aggiungi esercizi"
  description="Partono con i valori dell'ultima volta, oppure con quelli proposti."
  {excluded}
  excludedLabel="Già nella scheda"
  onpick={add}
/>
<PlanEntrySheet
  bind:open={entryOpen}
  {entry}
  index={Math.max(0, entryIndex)}
  count={draft.exercises.length}
  onchange={change}
  onmove={(toIndex) => entry && move(entry.id, toIndex)}
  ondetail={showDetail}
  onremove={removeEntry}
  onclose={entryClosed}
/>
<ExerciseDetailSheet bind:open={detailOpen} exerciseId={detailId} />

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 20;
    padding-top: env(safe-area-inset-top);
    border-bottom: 1px solid var(--separator);
    background: var(--bar);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    backdrop-filter: saturate(180%) blur(20px);
  }

  .bar-content {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: var(--space-2);
    max-width: var(--content-max);
    height: var(--header-height);
    margin: 0 auto;
    padding: 0 calc(var(--page-padding) - 10px);
  }

  .title {
    overflow: hidden;
    font-size: 17px;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .text-button {
    justify-self: start;
    min-height: 44px;
    padding: 0 10px;
    color: var(--accent-text);
    font-size: 17px;
  }

  .text-button.save {
    justify-self: end;
    font-weight: 700;
  }

  .text-button:disabled {
    color: var(--text-3);
  }

  .page {
    padding-top: var(--space-5);
  }

  .details,
  .exercises {
    display: grid;
    gap: var(--space-4);
  }

  .categories {
    display: grid;
    gap: var(--space-2);
  }

  .label {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-1) var(--space-3);
  }

  .summary {
    color: var(--text-2);
    font-size: 14px;
  }

  .empty {
    border: 1px dashed var(--control-border);
    border-radius: var(--radius-lg);
  }

  .empty.invalid {
    border-color: var(--danger);
  }

  .error {
    color: var(--danger);
    font-size: 14px;
    font-weight: 600;
  }

  .hint {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.45;
  }

  .inline-icon {
    display: inline-grid;
    vertical-align: -3px;
    color: var(--text-2);
  }
</style>
