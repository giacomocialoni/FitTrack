<script lang="ts">
  import { untrack } from "svelte";
  import { firstWeightKg, latestWeight } from "../../lib/domain/body-weight";
  import { type BodyWeightEntry, limits } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { dailyActions } from "../../lib/state/daily-actions";
  import Button from "../../lib/ui/Button.svelte";
  import { confirm } from "../../lib/ui/confirm.svelte";
  import DateTimeField from "../../lib/ui/DateTimeField.svelte";
  import { formatShortDate, formatWeight, formatWeightValue } from "../../lib/ui/format";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import Stepper from "../../lib/ui/Stepper.svelte";

  interface Props {
    open: boolean;
    /** La misura da correggere; senza, il foglio ne registra una nuova. */
    entry?: BodyWeightEntry | null;
  }

  let { open = $bindable(false), entry = null }: Props = $props();

  let weightKg = $state(firstWeightKg);
  let measuredAt = $state(new Date());
  let error = $state<string | null>(null);
  let saving = $state(false);

  // A ogni apertura: la misura da correggere, oppure l'ultima misura e adesso.
  $effect(() => {
    if (open) {
      untrack(() => {
        weightKg = entry?.weightKg ?? latestWeight(app.data.bodyWeight)?.latest.weightKg ?? firstWeightKg;
        measuredAt = entry ? new Date(entry.measuredAt) : new Date();
        error = null;
      });
    }
  });

  async function save(): Promise<void> {
    saving = true;
    const result = entry
      ? await dailyActions.updateWeight(entry.id, weightKg, measuredAt)
      : await dailyActions.addWeight(weightKg, measuredAt);
    saving = false;
    if (result.kind === "saved") {
      open = false;
    } else if (result.kind === "invalid") {
      error =
        result.problem === "future"
          ? "Scegli un momento già passato: la misura non può essere nel futuro."
          : `Il peso va da ${limits.bodyWeightKg.min} a ${limits.bodyWeightKg.max} kg.`;
    }
  }

  async function remove(): Promise<void> {
    if (!entry) {
      return;
    }
    const confirmed = await confirm({
      title: "Eliminare la misura?",
      message: `${formatWeight(entry.weightKg)} del ${formatShortDate(new Date(entry.measuredAt))}.`,
      confirmLabel: "Elimina la misura",
      destructive: true,
    });
    if (confirmed && (await dailyActions.removeWeight(entry.id))) {
      open = false;
    }
  }
</script>

<Sheet
  bind:open
  title={entry ? "Correggi la misura" : "Nuova misura del peso"}
  description={entry ? "Cambia il peso o il momento della misura." : "In kg, con una cifra decimale. Parte dall'ultima misura."}
>
  <div class="weight">
    <Stepper
      bind:value={weightKg}
      label="Peso"
      min={limits.bodyWeightKg.min}
      max={limits.bodyWeightKg.max}
      step={0.1}
      decimals={1}
      unit="kg"
      size="lg"
      format={formatWeightValue}
      onchange={() => (error = null)}
    />
  </div>
  <DateTimeField
    bind:value={measuredAt}
    label="Data e ora"
    max={new Date()}
    error={error ?? undefined}
    onchange={() => (error = null)}
  />
  {#snippet actions()}
    <Button size="lg" full disabled={saving} onclick={save}>{entry ? "Salva le modifiche" : "Salva"}</Button>
    {#if entry}
      <div class="danger">
        <Button variant="plain" full icon="trash" disabled={saving} onclick={remove}>Elimina la misura</Button>
      </div>
    {/if}
  {/snippet}
</Sheet>

<style>
  .weight {
    display: grid;
    justify-items: center;
    padding: var(--space-2) 0;
  }

  .danger {
    display: grid;
  }

  .danger :global(button) {
    color: var(--danger);
  }
</style>
