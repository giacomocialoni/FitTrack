<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";

  interface Props extends HTMLButtonAttributes {
    icon: IconName;
    /** Obbligatorio: è il nome del pulsante per VoiceOver. */
    label: string;
    variant?: "plain" | "filled" | "accent";
    size?: "sm" | "md";
  }

  let { icon, label, variant = "plain", size = "md", class: className = "", ...rest }: Props = $props();
</script>

<button type="button" class="icon-button {variant} {size} {className}" aria-label={label} {...rest}>
  <Icon name={icon} />
</button>

<style>
  .icon-button {
    position: relative;
    display: inline-grid;
    flex: none;
    place-items: center;
    width: var(--touch);
    height: var(--touch);
    border-radius: var(--radius-full);
    color: var(--text);
    font-size: 22px;
    transition:
      transform var(--duration-fast) var(--ease-out),
      background-color var(--duration-fast) var(--ease-out);
  }

  /* Anche il formato piccolo resta facile da colpire: l'area di tocco è di 44 px. */
  .sm {
    width: 34px;
    height: 34px;
    font-size: 18px;
  }

  .sm::after {
    position: absolute;
    inset: -5px;
    content: "";
  }

  .icon-button:active:not(:disabled) {
    transform: scale(0.92);
  }

  .icon-button:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .plain:active:not(:disabled) {
    background: var(--fill);
  }

  .filled {
    background: var(--fill);
  }

  .filled:active:not(:disabled) {
    background: var(--fill-strong);
  }

  .accent {
    background: var(--accent);
    color: var(--on-accent);
  }
</style>
