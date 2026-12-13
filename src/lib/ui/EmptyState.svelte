<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";

  interface Props {
    icon?: IconName;
    title: string;
    /** Livello del titolo nella pagina. */
    level?: 1 | 2 | 3;
    children?: Snippet;
    actions?: Snippet;
  }

  let { icon, title, level = 2, children, actions }: Props = $props();
</script>

<div class="empty">
  {#if icon}<span class="art"><Icon name={icon} /></span>{/if}
  <svelte:element this={`h${level}`} class="title">{title}</svelte:element>
  {#if children}<div class="text">{@render children()}</div>{/if}
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</div>

<style>
  .empty {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    padding: var(--space-8) var(--space-5);
    text-align: center;
  }

  .art {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    margin-bottom: var(--space-2);
    border-radius: var(--radius-lg);
    background: var(--accent-soft);
    color: var(--accent-text);
    font-size: 32px;
  }

  .title {
    font-size: 20px;
    font-weight: 750;
    letter-spacing: -0.01em;
    line-height: 1.25;
  }

  .text {
    max-width: 34ch;
    color: var(--text-2);
    font-size: 15px;
    line-height: 1.5;
  }

  .actions {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    max-width: 320px;
    margin-top: var(--space-4);
  }
</style>
