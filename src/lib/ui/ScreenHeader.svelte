<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    title: string;
    /** Riga piccola sopra il titolo, per esempio la data. */
    eyebrow?: string;
    subtitle?: string;
    /** Pulsante Indietro nella barra in alto. */
    back?: { label: string; onclick: () => void };
    /** Pulsanti a destra nella barra in alto. */
    actions?: Snippet;
  }

  let { title, eyebrow, subtitle, back, actions }: Props = $props();

  let bar = $state<HTMLElement>();
  let heading = $state<HTMLElement>();
  let condensed = $state(false);

  // Quando il titolo grande scorre sotto la barra, la barra mostra quello piccolo.
  $effect(() => {
    if (!bar || !heading) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        condensed = entry ? !entry.isIntersecting : false;
      },
      { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` },
    );
    observer.observe(heading);
    return () => observer.disconnect();
  });
</script>

<header class="bar" class:condensed bind:this={bar}>
  <div class="bar-content">
    <div class="side">
      {#if back}
        <button type="button" class="back" onclick={back.onclick}>
          <Icon name="caret-left" />
          <span>{back.label}</span>
        </button>
      {/if}
    </div>
    <p class="compact-title" aria-hidden="true">{title}</p>
    <div class="side end">
      {@render actions?.()}
    </div>
  </div>
</header>

<div class="hero">
  {#if eyebrow}<p class="eyebrow">{eyebrow}</p>{/if}
  <h1 bind:this={heading}>{title}</h1>
  {#if subtitle}<p class="subtitle">{subtitle}</p>{/if}
</div>

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 20;
    padding-top: env(safe-area-inset-top);
    border-bottom: 1px solid transparent;
    /* Del colore della pagina: la riga sopra il titolo scorre sotto la barra, non attraverso. */
    background: var(--bg);
    transition:
      background-color var(--duration-base) var(--ease-out),
      border-color var(--duration-base) var(--ease-out);
  }

  .condensed {
    border-bottom-color: var(--separator);
    background: var(--bar);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    backdrop-filter: saturate(180%) blur(20px);
  }

  .bar-content {
    display: grid;
    /* I lati hanno sempre il loro spazio; un titolo lungo si accorcia con i puntini. */
    grid-template-columns: minmax(max-content, 1fr) minmax(0, auto) minmax(max-content, 1fr);
    align-items: center;
    gap: var(--space-2);
    max-width: var(--content-max);
    height: var(--header-height);
    margin: 0 auto;
    padding: 0 calc(var(--page-padding) - 10px);
  }

  .side {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  .side.end {
    justify-content: flex-end;
  }

  .compact-title {
    overflow: hidden;
    font-size: 17px;
    font-weight: 700;
    opacity: 0;
    text-overflow: ellipsis;
    white-space: nowrap;
    transform: translateY(4px);
    transition:
      opacity var(--duration-base) var(--ease-out),
      transform var(--duration-base) var(--ease-out);
  }

  .condensed .compact-title {
    opacity: 1;
    transform: none;
  }

  .back {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: var(--touch);
    padding: 0 10px 0 4px;
    color: var(--accent-text);
    font-size: 17px;
    font-weight: 600;
  }

  .back :global(.icon) {
    font-size: 22px;
  }

  .hero {
    display: grid;
    gap: var(--space-1);
    max-width: var(--content-max);
    margin: 0 auto;
    padding: var(--space-1) var(--page-padding) var(--space-5);
  }

  .eyebrow {
    color: var(--accent-text);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  h1 {
    font-size: 34px;
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1.08;
  }

  .subtitle {
    color: var(--text-2);
    font-size: 16px;
  }
</style>
