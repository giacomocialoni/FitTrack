<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { IconName } from "../../lib/ui/icons";

  interface Props {
    icon: IconName;
    title: string;
    /** Messaggio tecnico, mostrato solo a richiesta. */
    details?: string;
    children: Snippet;
    actions?: Snippet;
  }

  let { icon, title, details, children, actions }: Props = $props();
</script>

<main class="system">
  <span class="art"><Icon name={icon} /></span>
  <h1>{title}</h1>
  <div class="text">{@render children()}</div>
  {#if details}
    <details>
      <summary>Dettagli</summary>
      <p class="details">{details}</p>
    </details>
  {/if}
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</main>

<style>
  .system {
    display: grid;
    align-content: center;
    justify-items: center;
    gap: var(--space-3);
    max-width: 440px;
    min-height: 100dvh;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + var(--space-6)) var(--page-padding)
      calc(env(safe-area-inset-bottom) + var(--space-6));
    text-align: center;
  }

  .art {
    display: grid;
    place-items: center;
    width: 72px;
    height: 72px;
    margin-bottom: var(--space-2);
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--warning) 14%, var(--card));
    color: var(--warning);
    font-size: 36px;
  }

  h1 {
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.2;
  }

  .text {
    color: var(--text-2);
    font-size: 16px;
    line-height: 1.5;
  }

  details {
    color: var(--text-2);
    font-size: 14px;
  }

  summary {
    min-height: var(--touch);
    padding: var(--space-3);
    cursor: pointer;
  }

  .details {
    padding: var(--space-3);
    border-radius: var(--radius-sm);
    background: var(--fill);
    color: var(--text);
    font-size: 13px;
    text-align: left;
    overflow-wrap: anywhere;
  }

  .actions {
    display: grid;
    gap: var(--space-3);
    width: 100%;
    margin-top: var(--space-4);
  }
</style>
