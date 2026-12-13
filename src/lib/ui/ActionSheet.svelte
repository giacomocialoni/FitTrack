<script lang="ts" module>
  import type { IconName } from "./icons";

  export interface ActionItem {
    label: string;
    /** Riga sotto l'etichetta, per esempio perché l'azione non è disponibile. */
    hint?: string;
    icon?: IconName;
    destructive?: boolean;
    disabled?: boolean;
    run: () => void;
  }
</script>

<script lang="ts">
  import List from "./List.svelte";
  import ListRow from "./ListRow.svelte";
  import Sheet from "./Sheet.svelte";

  interface Props {
    open: boolean;
    title: string;
    description?: string;
    items: readonly ActionItem[];
  }

  let { open = $bindable(false), title, description, items }: Props = $props();

  // L'azione parte a foglio chiuso: se ne apre un altro, i due non si sovrappongono.
  let chosen: ActionItem | null = null;

  function choose(item: ActionItem): void {
    chosen = item;
    open = false;
  }

  function closed(): void {
    const item = chosen;
    chosen = null;
    item?.run();
  }
</script>

<Sheet bind:open {title} {description} onclose={closed}>
  <List>
    {#each items as item (item.label)}
      <ListRow
        title={item.label}
        subtitle={item.hint}
        icon={item.icon}
        iconTone={item.destructive ? "danger" : "neutral"}
        destructive={item.destructive}
        disabled={item.disabled}
        chevron={false}
        onclick={() => choose(item)}
      />
    {/each}
  </List>
</Sheet>
