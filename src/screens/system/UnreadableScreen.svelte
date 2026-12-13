<script lang="ts">
  import { toDateKey } from "../../lib/domain/dates";
  import { toJsonText } from "../../lib/data/formats";
  import { app } from "../../lib/state/app.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { downloadText } from "../../lib/ui/download";
  import { showToast } from "../../lib/ui/toast.svelte";
  import SystemMessage from "./SystemMessage.svelte";

  interface Props {
    error: Error;
  }

  let { error }: Props = $props();

  async function exportData(): Promise<void> {
    try {
      const raw = await app.exportRaw();
      downloadText(`fittrack-dati-illeggibili-${toDateKey(new Date())}.json`, toJsonText(raw));
    } catch (exportError) {
      showToast(`Esportazione non riuscita. ${(exportError as Error).message}`, { tone: "danger" });
    }
  }
</script>

<SystemMessage icon="warning-circle" title="Non riesco a leggere i dati salvati" details={error.message}>
  <p>
    Non li ho modificati né sovrascritti. Puoi esportarli così come sono e conservarli: con il file si possono
    recuperare.
  </p>
  {#snippet actions()}
    <Button size="lg" full icon="download-simple" onclick={exportData}>Esporta i dati</Button>
    <Button size="lg" full variant="secondary" onclick={() => location.reload()}>Riprova</Button>
  {/snippet}
</SystemMessage>
