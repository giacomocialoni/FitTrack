<script lang="ts">
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SettingsButton from "../SettingsButton.svelte";
</script>

<ScreenHeader title="Stats">
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page">
  <Card>
    <EmptyState icon="chart-bar" title="Statistiche">
      La settimana in numeri, le serie per gruppo muscolare, l'andamento degli esercizi, lo storico e il peso
      corporeo arrivano nella fase 6.
    </EmptyState>
  </Card>
</div>
