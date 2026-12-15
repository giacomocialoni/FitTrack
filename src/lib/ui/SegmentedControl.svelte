<script lang="ts" generics="T extends string | number">
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons";

  interface Option {
    value: T;
    label: string;
    icon?: IconName;
  }

  interface Props {
    value: T;
    options: readonly Option[];
    /** Nome del gruppo per VoiceOver. */
    label: string;
    onchange?: (value: T) => void;
  }

  let { value = $bindable(), options, label, onchange }: Props = $props();

  const name = $props.id();
  const index = $derived(Math.max(0, options.findIndex((option) => option.value === value)));
</script>

<fieldset class="segmented" style:--count={options.length} style:--index={index}>
  <legend class="visually-hidden">{label}</legend>
  <span class="indicator" aria-hidden="true"></span>
  {#each options as option (option.value)}
    <label class="segment" class:selected={option.value === value} class:stacked={option.icon !== undefined}>
      <input
        class="visually-hidden"
        type="radio"
        {name}
        value={option.value}
        checked={option.value === value}
        onchange={() => {
          value = option.value;
          onchange?.(option.value);
        }}
      />
      {#if option.icon}<Icon name={option.icon} />{/if}
      <span>{option.label}</span>
    </label>
  {/each}
</fieldset>

<style>
  .segmented {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    min-width: 0;
    margin: 0;
    padding: 3px;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--fill);
  }

  .indicator {
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 3px;
    width: calc((100% - 6px) / var(--count));
    border-radius: 11px;
    background: var(--raised);
    box-shadow: 0 1px 4px rgb(0 0 0 / 18%);
    transform: translateX(calc(100% * var(--index)));
    transition: transform var(--duration-base) var(--ease-out);
  }

  .segment {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 var(--space-2);
    border-radius: 11px;
    color: var(--text-2);
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    transition: color var(--duration-base) var(--ease-out);
  }

  .segment span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Con le icone: icona sopra e testo sotto, così anche le etichette lunghe ci stanno. */
  .stacked {
    flex-direction: column;
    gap: 2px;
    min-height: 56px;
    font-size: 13px;
  }

  .stacked :global(.icon) {
    font-size: 20px;
  }

  .selected {
    color: var(--text);
  }

  .segment:has(input:focus-visible) {
    outline: 2px solid var(--accent-text);
    outline-offset: -2px;
  }
</style>
