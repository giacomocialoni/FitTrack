<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Titolo del gruppo, sopra l'elenco. */
    title?: string;
    /** Nota sotto l'elenco. */
    footer?: string;
    children: Snippet;
  }

  let { title, footer, children }: Props = $props();
  const id = $props.id();
</script>

<section class="group" aria-labelledby={title ? id : undefined}>
  {#if title}<h2 {id} class="title">{title}</h2>{/if}
  <ul class="list">
    {@render children()}
  </ul>
  {#if footer}<p class="footer">{footer}</p>{/if}
</section>

<style>
  .group {
    display: grid;
    gap: var(--space-2);
  }

  .title {
    padding: 0 var(--space-4);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .list {
    overflow: hidden;
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .footer {
    padding: 0 var(--space-4);
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.45;
  }
</style>
