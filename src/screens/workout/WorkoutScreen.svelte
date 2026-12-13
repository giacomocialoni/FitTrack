<script lang="ts">
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SettingsButton from "../SettingsButton.svelte";
</script>

<ScreenHeader title="Workout">
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page">
  <Card>
    <EmptyState icon="barbell" title="Schede ed esercizi">
      Elenco ed editor delle schede, progressione, importazione ed esportazione e catalogo degli esercizi arrivano
      nella fase 4.
    </EmptyState>
  </Card>
</div>
