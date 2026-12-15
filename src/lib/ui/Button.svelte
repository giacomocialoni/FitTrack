<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";

  interface Props extends HTMLButtonAttributes {
    /** primary: l'azione principale; secondary: alternativa; plain: solo testo; danger: azione distruttiva. */
    variant?: "primary" | "secondary" | "plain" | "danger";
    /** lg per le azioni principali, grandi e facili da colpire col pollice. */
    size?: "sm" | "md" | "lg";
    icon?: IconName;
    full?: boolean;
    children?: Snippet;
  }

  let {
    variant = "primary",
    size = "md",
    icon,
    full = false,
    type = "button",
    class: className = "",
    children,
    ...rest
  }: Props = $props();
</script>

<button {type} class="button {variant} {size} {className}" class:full {...rest}>
  {#if icon}<Icon name={icon} />{/if}
  {#if children}<span class="label">{@render children()}</span>{/if}
</button>

<style>
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 48px;
    padding: 0 var(--space-5);
    border-radius: var(--radius-md);
    font-size: 16px;
    font-weight: 650;
    letter-spacing: -0.01em;
    line-height: 1.15;
    text-align: center;
    transition:
      transform var(--duration-fast) var(--ease-out),
      filter var(--duration-fast) var(--ease-out),
      opacity var(--duration-fast) var(--ease-out);
  }

  .button:active:not(:disabled) {
    transform: scale(0.97);
    filter: brightness(0.92);
  }

  .button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .button :global(.icon) {
    font-size: 1.2em;
  }

  /* Il formato piccolo resta facile da colpire: l'area di tocco arriva a 44 px. */
  .sm {
    position: relative;
    min-height: 36px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-sm);
    font-size: 15px;
  }

  .sm:not(.plain)::after {
    position: absolute;
    inset: -4px 0;
    content: "";
  }

  .lg {
    min-height: var(--touch-large);
    padding: 0 var(--space-6);
    border-radius: var(--radius-lg);
    font-size: 17px;
    font-weight: 700;
  }

  .full {
    width: 100%;
  }

  .primary {
    background: var(--accent);
    color: var(--on-accent);
  }

  .secondary {
    background: var(--fill);
    color: var(--text);
  }

  .plain {
    min-height: var(--touch);
    padding: 0 var(--space-2);
    color: var(--accent-text);
  }

  .danger {
    background: var(--danger);
    color: var(--on-danger);
  }
</style>
