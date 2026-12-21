<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";
  import Toggle from "./Toggle.svelte";

  type Tone = "accent" | "neutral" | "success" | "warning" | "danger";

  interface Props {
    title: string;
    subtitle?: string;
    /** Testo a destra, per esempio il valore attuale di un'impostazione. */
    value?: string;
    icon?: IconName;
    iconTone?: Tone;
    /** Riga che porta a un'altra schermata. */
    href?: string;
    /** Riga che esegue un'azione. */
    onclick?: (event: MouseEvent) => void;
    /** Riga con interruttore. */
    checked?: boolean;
    onchange?: (checked: boolean) => void;
    /** Azione distruttiva: testo rosso. */
    destructive?: boolean;
    /** Freccia a destra; predefinita per le righe che portano altrove. */
    chevron?: boolean;
    disabled?: boolean;
    leading?: Snippet;
    trailing?: Snippet;
    /** Sotto il sottotitolo, per esempio delle etichette (Tag). */
    details?: Snippet;
  }

  let {
    title,
    subtitle,
    value,
    icon,
    iconTone = "neutral",
    href,
    onclick,
    checked = $bindable(),
    onchange,
    destructive = false,
    chevron = href !== undefined,
    disabled = false,
    leading,
    trailing,
    details,
  }: Props = $props();
</script>

{#snippet content()}
  {#if leading}
    {@render leading()}
  {:else if icon}
    <span class="badge {iconTone}"><Icon name={icon} /></span>
  {/if}
  <span class="text">
    <span class="title">{title}</span>
    {#if subtitle}<span class="subtitle">{subtitle}</span>{/if}
    {#if details}<span class="details">{@render details()}</span>{/if}
  </span>
  {#if value}<span class="value">{value}</span>{/if}
  {#if trailing}{@render trailing()}{/if}
{/snippet}

<li class="item" class:destructive class:disabled>
  {#if checked !== undefined}
    <label class="row">
      {@render content()}
      <Toggle
        checked={checked}
        {disabled}
        onchange={(next) => {
          checked = next;
          onchange?.(next);
        }}
      />
    </label>
  {:else if href !== undefined}
    <a class="row interactive" {href} {onclick} aria-disabled={disabled ? "true" : undefined}>
      {@render content()}
      {#if chevron}<span class="chevron"><Icon name="caret-right" /></span>{/if}
    </a>
  {:else if onclick}
    <button type="button" class="row interactive" {disabled} {onclick}>
      {@render content()}
      {#if chevron}<span class="chevron"><Icon name="caret-right" /></span>{/if}
    </button>
  {:else}
    <div class="row">
      {@render content()}
    </div>
  {/if}
</li>

<style>
  .item:not(:first-child) .row::before {
    position: absolute;
    top: 0;
    right: 0;
    left: var(--space-4);
    height: 1px;
    background: var(--separator);
    content: "";
  }

  .row {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 56px;
    padding: var(--space-3) var(--space-4);
    color: var(--text);
    text-align: left;
  }

  label.row {
    cursor: pointer;
  }

  .interactive {
    transition: background-color var(--duration-fast) var(--ease-out);
  }

  .interactive:active:not(:disabled) {
    background: var(--fill);
  }

  .interactive:focus-visible {
    outline-offset: -2px;
  }

  .badge {
    display: grid;
    flex: none;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-sm);
    background: var(--fill);
    color: var(--text);
    font-size: 19px;
  }

  .badge.accent {
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .badge.success {
    color: var(--success);
  }

  .badge.warning {
    color: var(--warning);
  }

  .badge.danger {
    color: var(--danger);
  }

  .text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .title {
    font-size: 17px;
    font-weight: 500;
    line-height: 1.25;
  }

  .subtitle {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.35;
  }

  .details {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) 6px;
    margin-top: var(--space-1);
  }

  .value {
    flex: none;
    max-width: 45%;
    overflow: hidden;
    color: var(--text-2);
    font-size: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .chevron {
    flex: none;
    color: var(--text-3);
    font-size: 16px;
  }

  .destructive .title {
    color: var(--danger);
  }

  .disabled .row {
    opacity: 0.45;
    pointer-events: none;
  }
</style>
