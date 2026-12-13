<script lang="ts">
  import { planActions } from "../../lib/state/plan-actions";
  import Alert from "../../lib/ui/Alert.svelte";

  interface Props {
    /** Vero mentre il file si legge e si salva. */
    importing?: boolean;
  }

  let { importing = $bindable(false) }: Props = $props();

  let input = $state<HTMLInputElement>();
  let error = $state<string | null>(null);

  /** Apre la scelta del file: un file di schede o un backup, anche della v1 (§8). */
  export function pick(): void {
    input?.click();
  }

  async function importFile(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const field = event.currentTarget;
    const file = field.files?.[0];
    // Si svuota subito: scegliere di nuovo lo stesso file deve funzionare.
    field.value = "";
    if (!file) {
      return;
    }
    importing = true;
    try {
      const result = await planActions.importText(await file.text());
      error = result.kind === "invalid" ? result.message : null;
    } catch {
      error = "Non sono riuscito a leggere il file. Riprova, oppure scegline un altro.";
    } finally {
      importing = false;
    }
  }
</script>

{#if error}
  <Alert tone="danger" title="File non importato" live ondismiss={() => (error = null)}>{error}</Alert>
{/if}

<input
  bind:this={input}
  class="visually-hidden"
  type="file"
  accept=".json,application/json"
  tabindex="-1"
  aria-hidden="true"
  onchange={importFile}
/>
