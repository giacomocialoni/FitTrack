<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";

  interface Props {
    label: string;
    selected?: boolean;
    icon?: IconName;
    /** Numero accanto all'etichetta, per esempio i risultati di un filtro. */
    count?: number;
    disabled?: boolean;
    onclick?: (event: MouseEvent) => void;
  }

  let { label, selected = false, icon, count, disabled = false, onclick }: Props = $props();
</script>

<button type="button" class="chip" class:selected aria-pressed={selected} {disabled} {onclick}>
  {#if icon}<Icon name={icon} />{/if}
  <span>{label}</span>
  {#if count !== undefined}<span class="count num">{count}</span>{/if}
</button>

<style>
  .chip {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 14px;
    border-radius: var(--radius-full);
    background: var(--fill);
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    transition:
      background-color var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out);
  }

  /* Area di tocco di 44 px anche se il chip è più basso. */
  .chip {
    position: relative;
  }

  .chip::after {
    position: absolute;
    inset: -4px 0;
    content: "";
  }

  .chip:active:not(:disabled) {
    transform: scale(0.96);
  }

  .selected {
    background: var(--text);
    color: var(--bg);
  }

  .count {
    color: var(--text-2);
    font-size: 13px;
  }

  .selected .count {
    color: inherit;
    opacity: 0.7;
  }

  .chip:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
</style>
