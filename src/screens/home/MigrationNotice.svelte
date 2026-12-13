<script lang="ts">
  import type { MigrationNotice } from "../../lib/state/app.svelte";
  import { describeImportSummary } from "../../lib/state/messages";
  import Alert from "../../lib/ui/Alert.svelte";

  interface Props {
    notice: MigrationNotice;
    ondismiss: () => void;
  }

  let { notice, ondismiss }: Props = $props();
</script>

{#if notice.kind === "done"}
  <Alert tone="success" title="Dati della versione precedente recuperati" {ondismiss} live>
    Ho trovato {describeImportSummary(notice.summary)}. I dati originali restano dove sono, intatti.
  </Alert>
{:else}
  <Alert tone="warning" title="Non ho recuperato i dati della versione precedente" {ondismiss} live>
    {notice.error.message} I dati originali restano intatti: riproverò al prossimo avvio.
  </Alert>
{/if}
