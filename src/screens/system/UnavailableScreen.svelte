<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import SystemMessage from "./SystemMessage.svelte";

  interface Props {
    error: Error;
  }

  let { error }: Props = $props();
</script>

<SystemMessage icon="database" title="Non riesco ad aprire l'archivio" details={error.message}>
  <p>
    L'app salva i dati sul dispositivo. Succede, per esempio, nella navigazione privata o quando lo spazio è
    esaurito. Nessun dato è stato modificato.
  </p>
  {#snippet actions()}
    <Button size="lg" full onclick={() => location.reload()}>Riprova</Button>
  {/snippet}
</SystemMessage>
