<script lang="ts">
  import { untrack } from "svelte";
  import { firstWeightKg, latestWeight } from "../../lib/domain/body-weight";
  import { limits } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { dailyActions } from "../../lib/state/daily-actions";
  import Button from "../../lib/ui/Button.svelte";
  import DateTimeField from "../../lib/ui/DateTimeField.svelte";
  import { formatWeightValue } from "../../lib/ui/format";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import Stepper from "../../lib/ui/Stepper.svelte";

  interface Props {
    open: boolean;
  }

  let { open = $bindable(false) }: Props = $props();

  let weightKg = $state(firstWeightKg);
  let measuredAt = $state(new Date());
  let error = $state<string | null>(null);
  let saving = $state(false);

  // A ogni apertura si riparte dall'ultima misura e da adesso.
  $effect(() => {
    if (open) {
      untrack(() => {
        weightKg = latestWeight(app.data.bodyWeight)?.latest.weightKg ?? firstWeightKg;
        measuredAt = new Date();
        error = null;
      });
    }
  });

  async function save(): Promise<void> {
    saving = true;
    const result = await dailyActions.addWeight(weightKg, measuredAt);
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
</script>

<Sheet bind:open title="Nuova misura del peso" description="In kg, con una cifra decimale. Parte dall'ultima misura.">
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
    <Button size="lg" full disabled={saving} onclick={save}>Salva</Button>
  {/snippet}
</Sheet>

<style>
  .weight {
    display: grid;
    justify-items: center;
    padding: var(--space-2) 0;
  }
</style>
