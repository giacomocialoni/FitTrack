<script lang="ts">
  import { periodSetCounts } from "../../lib/domain/stats";
  import { type MuscleGroup, muscleGroups, type Session } from "../../lib/domain/types";
  import { countLabel } from "../../lib/state/messages";
  import Icon from "../../lib/ui/Icon.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";

  interface Props {
    open: boolean;
    selected: MuscleGroup;
    sessions: readonly Session[];
    /** Oggi, a mezzanotte. */
    today: Date;
    onselect: (group: MuscleGroup) => void;
  }

  let { open = $bindable(false), selected, sessions, today, onselect }: Props = $props();

  // Si conta solo a foglio aperto.
  const groups = $derived(
    open ? muscleGroups.map((group) => ({ group, sets: periodSetCounts(sessions, group, 30, today).current })) : [],
  );
</script>

<Sheet bind:open title="Gruppo muscolare" description="Serie degli ultimi 30 giorni, muscoli secondari compresi.">
  <List>
    {#each groups as item (item.group)}
      <ListRow
        title={item.group}
        value={countLabel(item.sets, "serie", "serie")}
        onclick={() => {
          onselect(item.group);
          open = false;
        }}
      >
        {#snippet trailing()}
          <span class="check" class:shown={item.group === selected}>
            <Icon name="check" size={18} />
            {#if item.group === selected}<span class="visually-hidden">scelto</span>{/if}
          </span>
        {/snippet}
      </ListRow>
    {/each}
  </List>
</Sheet>

<style>
  .check {
    display: inline-flex;
    width: 18px;
    color: var(--accent-text);
    visibility: hidden;
  }

  .check.shown {
    visibility: visible;
  }
</style>
