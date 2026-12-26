<script lang="ts">
  import { type StatsSection, statsView } from "../../lib/state/stats-view.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SegmentedControl from "../../lib/ui/SegmentedControl.svelte";
  import SettingsButton from "../SettingsButton.svelte";
  import HistoryView from "./HistoryView.svelte";
  import ProgressView from "./ProgressView.svelte";
  import WeightView from "./WeightView.svelte";

  const sections: { value: StatsSection; label: string }[] = [
    { value: "progress", label: "Progressi" },
    { value: "history", label: "Storico" },
    { value: "weight", label: "Peso" },
  ];
</script>

<ScreenHeader title="Stats">
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page cascade">
  <SegmentedControl bind:value={statsView.section} options={sections} label="Sezione di Stats" />
  {#if statsView.section === "progress"}
    <ProgressView />
  {:else if statsView.section === "history"}
    <HistoryView />
  {:else}
    <WeightView />
  {/if}
</div>
