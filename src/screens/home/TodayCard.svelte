<script lang="ts">
  import { latestWeight } from "../../lib/domain/body-weight";
  import { toDateKey } from "../../lib/domain/dates";
  import { app } from "../../lib/state/app.svelte";
  import { dailyActions } from "../../lib/state/daily-actions";
  import { formatShortDate, formatTime, formatWeight, formatWeightChange, joinParts } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import WeightEntrySheet from "../weight/WeightEntrySheet.svelte";

  interface Props {
    /** Oggi, AAAA-MM-GG. */
    todayKey: string;
  }

  let { todayKey }: Props = $props();

  // Si può sovrascrivere: l'interruttore cambia subito, e torna indietro se il salvataggio non riesce.
  let creatine = $derived(app.data.creatine.includes(todayKey));
  const weight = $derived(latestWeight(app.data.bodyWeight));
  let weightOpen = $state(false);

  const weightSubtitle = $derived.by(() => {
    if (!weight) {
      return "Ancora nessuna misura: aggiungi la prima";
    }
    const date = new Date(weight.latest.measuredAt);
    // Corto, per stare su una riga accanto al peso anche con una variazione.
    const when = toDateKey(date) === todayKey ? `oggi, ${formatTime(date)}` : formatShortDate(date);
    const change = weight.change;
    if (change === null) {
      return when;
    }
    return joinParts([when, change === 0 ? "stabile" : formatWeightChange(change)]);
  });
</script>

<List title="Oggi">
  <ListRow
    icon="pill"
    iconTone="accent"
    title="Creatina"
    subtitle={creatine ? "Presa oggi" : "Non ancora presa oggi"}
    bind:checked={creatine}
    onchange={(taken) => void dailyActions.setCreatine(todayKey, taken)}
  />
  <ListRow
    icon="scales"
    iconTone="accent"
    title="Peso"
    subtitle={weightSubtitle}
    value={weight ? formatWeight(weight.latest.weightKg) : undefined}
    onclick={() => (weightOpen = true)}
  >
    {#snippet trailing()}
      <span class="add"><Icon name="plus" size={18} /><span class="visually-hidden">: aggiungi una misura</span></span>
    {/snippet}
  </ListRow>
</List>

<WeightEntrySheet bind:open={weightOpen} />

<style>
  .add {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: var(--radius-full);
    background: var(--accent-soft);
    color: var(--accent-text);
  }
</style>
