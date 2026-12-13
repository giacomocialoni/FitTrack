<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";
  import type { IconName } from "./icons";

  type Tone = "info" | "success" | "warning" | "danger";

  interface Props {
    tone?: Tone;
    title?: string;
    children?: Snippet;
    actions?: Snippet;
    /** Mostra la X per chiudere l'avviso. */
    ondismiss?: () => void;
    /** Annuncia l'avviso a VoiceOver appena compare. */
    live?: boolean;
  }

  let { tone = "info", title, children, actions, ondismiss, live = false }: Props = $props();

  const icons: Record<Tone, IconName> = {
    info: "info",
    success: "check-circle",
    warning: "warning",
    danger: "warning-circle",
  };
</script>

<div class="alert {tone}" role={live ? (tone === "danger" ? "alert" : "status") : undefined}>
  <span class="icon"><Icon name={icons[tone]} /></span>
  <div class="content">
    {#if title}<p class="title">{title}</p>{/if}
    {#if children}<div class="message">{@render children()}</div>{/if}
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
  </div>
  {#if ondismiss}
    <IconButton icon="x" label="Chiudi l'avviso" size="sm" onclick={ondismiss} />
  {/if}
</div>

<style>
  .alert {
    --tone: var(--accent-text);
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--tone) 12%, var(--card));
  }

  .info {
    --tone: var(--text-2);
  }

  .success {
    --tone: var(--success);
  }

  .warning {
    --tone: var(--warning);
  }

  .danger {
    --tone: var(--danger);
  }

  .icon {
    flex: none;
    padding-top: 1px;
    color: var(--tone);
    font-size: 22px;
  }

  .content {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
  }

  .title {
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
  }

  .message {
    color: var(--text);
    font-size: 15px;
    line-height: 1.45;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  .alert :global(.icon-button) {
    margin: -6px -6px 0 0;
  }
</style>
