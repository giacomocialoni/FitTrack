<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Titolo sopra la scheda, come nei gruppi degli elenchi. */
    title?: string;
    /** Senza margini interni, per contenuti che arrivano ai bordi. */
    flush?: boolean;
    children: Snippet;
  }

  let { title, flush = false, children }: Props = $props();
  const id = $props.id();
</script>

<section class="group" aria-labelledby={title ? id : undefined}>
  {#if title}<h2 {id} class="title">{title}</h2>{/if}
  <div class="surface" class:flush>
    {@render children()}
  </div>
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

  .surface {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .flush {
    padding: 0;
  }
</style>
