<script lang="ts">
  import { onDestroy } from "svelte";
  import { router } from "../../lib/state/router.svelte";
  import { workout } from "../../lib/state/workout.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import ActiveSession from "./ActiveSession.svelte";
  import SummaryView from "./SummaryView.svelte";

  // Il riepilogo resta finché si è qui: uscendo, l'allenamento concluso è nello storico.
  onDestroy(() => {
    if (!workout.session) {
      workout.closeSummary();
    }
  });
</script>

{#if workout.session}
  <ActiveSession session={workout.session} />
{:else if workout.summary}
  <SummaryView summary={workout.summary} />
{:else}
  <div class="empty">
    <EmptyState icon="barbell" title="Nessun allenamento in corso" level={1}>
      Puoi iniziarne uno da Workout: da una scheda oppure libero.
      {#snippet actions()}
        <Button size="lg" full onclick={() => router.navigate({ name: "workout" })}>Vai a Workout</Button>
      {/snippet}
    </EmptyState>
  </div>
{/if}

<style>
  .empty {
    display: grid;
    align-content: center;
    min-height: 100dvh;
    max-width: var(--content-max);
    margin: 0 auto;
    padding: env(safe-area-inset-top) var(--page-padding) env(safe-area-inset-bottom);
  }
</style>
