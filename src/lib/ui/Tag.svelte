<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";

  interface Props {
    tone?: "accent" | "success" | "neutral";
    icon?: IconName;
    children: Snippet;
  }

  let { tone = "neutral", icon, children }: Props = $props();
</script>

<!-- Etichetta piccola, solo da leggere: per esempio «Prossima» o «2 progressioni» accanto a una scheda. -->
<span class="tag {tone}">
  {#if icon}<Icon name={icon} size={13} />{/if}
  {@render children()}
</span>

<style>
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: var(--radius-full);
    font-size: 12px;
    font-weight: 700;
    line-height: 16px;
    letter-spacing: 0.01em;
    white-space: nowrap;
  }

  .neutral {
    background: var(--fill);
    color: var(--text-2);
  }

  .accent {
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .success {
    background: color-mix(in srgb, var(--success) 16%, transparent);
    color: var(--success);
  }
</style>
