<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Titolo del gruppo, sopra l'elenco. */
    title?: string;
    /** Nota sotto l'elenco. */
    footer?: string;
    /** Tra il titolo e l'elenco, per esempio dei filtri. */
    toolbar?: Snippet;
    /** Le righe entrano una dopo l'altra (.cascade in app.css). */
    cascade?: boolean;
    children: Snippet;
  }

  let { title, footer, toolbar, cascade = false, children }: Props = $props();
  const id = $props.id();
</script>

<section class="group" aria-labelledby={title ? id : undefined}>
  {#if title}<h2 {id} class="title">{title}</h2>{/if}
  {#if toolbar}{@render toolbar()}{/if}
  <ul class="list" class:cascade>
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
