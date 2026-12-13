<script lang="ts">
  import { untrack } from "svelte";
  import { limits, type PlanCategory, planCategories, planCategoryLabels, type Session } from "../../lib/domain/types";
  import { suggestPlanCategory, suggestPlanName } from "../../lib/domain/workout";
  import { workout } from "../../lib/state/workout.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Chip from "../../lib/ui/Chip.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import TextField from "../../lib/ui/TextField.svelte";

  interface Props {
    open: boolean;
    session: Session;
  }

  let { open = $bindable(false), session }: Props = $props();

  let name = $state("");
  let category = $state<PlanCategory>("generic");
  let saving = $state(false);

  // A ogni apertura si riparte dalle proposte: nome dai gruppi più allenati, categoria uguale.
  $effect(() => {
    if (open) {
      untrack(() => {
        name = suggestPlanName(session);
        category = suggestPlanCategory(session);
      });
    }
  });

  async function save(): Promise<void> {
    saving = true;
    const plan = await workout.saveAsPlan(name, category);
    saving = false;
    // Il riepilogo mostra subito "Scheda salvata" al posto del pulsante.
    if (plan) {
      open = false;
    }
  }
</script>

<Sheet
  bind:open
  title="Salva come scheda"
  description="Con gli esercizi che hai fatto: tante serie quante ne hai completate, con i valori dell'ultima."
>
  <div class="form">
    <TextField bind:value={name} label="Nome della scheda" maxlength={limits.planName} />
    <div class="categories" role="group" aria-labelledby="category-label">
      <p id="category-label" class="label">Categoria</p>
      <div class="chips">
        {#each planCategories as item (item)}
          <Chip label={planCategoryLabels[item]} selected={category === item} onclick={() => (category = item)} />
        {/each}
      </div>
    </div>
  </div>
  {#snippet actions()}
    <Button size="lg" full icon="list-plus" disabled={saving} onclick={save}>Salva la scheda</Button>
  {/snippet}
</Sheet>

<style>
  .form {
    display: grid;
    gap: var(--space-5);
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
</style>
