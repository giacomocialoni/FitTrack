<script lang="ts">
  import { formatNumber, parseDecimal } from "./format";
  import Icon from "./Icon.svelte";
  import { clampValue, stepValue } from "./numeric";

  interface Props {
    value: number;
    /** Nome del valore: lo legge VoiceOver e, con showLabel, compare sopra. */
    label: string;
    showLabel?: boolean;
    min?: number;
    max?: number;
    step?: number;
    decimals?: number;
    /** Unità mostrata accanto al numero, per esempio "kg". */
    unit?: string;
    format?: (value: number) => string;
    parse?: (text: string) => number | null;
    size?: "md" | "lg";
    disabled?: boolean;
    onchange?: (value: number) => void;
  }

  let {
    value = $bindable(),
    label,
    showLabel = false,
    min = 0,
    max = 9999,
    step = 1,
    decimals = 0,
    unit,
    format = (number: number) => formatNumber(number, decimals),
    parse = parseDecimal,
    size = "md",
    disabled = false,
    onchange,
  }: Props = $props();

  const id = $props.id();
  const range = $derived({ min, max, step, decimals });
  let draft = $state<string | null>(null);
  const shown = $derived(draft ?? format(value));

  function set(next: number): boolean {
    if (next === value) {
      return false;
    }
    value = next;
    onchange?.(next);
    return true;
  }

  function change(direction: 1 | -1): boolean {
    return set(stepValue(value, direction, range));
  }

  // Tenendo premuto, il valore continua a cambiare.
  let repeatTimer: ReturnType<typeof setTimeout> | undefined;
  let repeated = false;

  function startRepeat(direction: 1 | -1): void {
    stopRepeat();
    repeated = false;
    repeatTimer = setTimeout(function tick() {
      repeated = true;
      repeatTimer = change(direction) ? setTimeout(tick, 70) : undefined;
    }, 450);
  }

  function stopRepeat(): void {
    clearTimeout(repeatTimer);
    repeatTimer = undefined;
  }

  function handleClick(direction: 1 | -1): void {
    if (repeated) {
      repeated = false;
      return;
    }
    change(direction);
  }

  function commit(): void {
    if (draft === null) {
      return;
    }
    const parsed = parse(draft);
    draft = null;
    if (parsed !== null) {
      set(clampValue(parsed, range));
    }
  }
</script>

<div class="stepper {size}" class:disabled>
  {#if showLabel}
    <label class="label" for={id}>{label}</label>
  {/if}
  <div class="row">
    <button
      type="button"
      class="step"
      aria-label="Diminuisci {label}"
      disabled={disabled || value <= min}
      onclick={() => handleClick(-1)}
      onpointerdown={() => startRepeat(-1)}
      onpointerup={stopRepeat}
      onpointerleave={stopRepeat}
      onpointercancel={stopRepeat}
      oncontextmenu={(event) => event.preventDefault()}
    >
      <Icon name="minus" />
    </button>
    <div class="value">
      <input
        {id}
        class="num"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        enterkeyhint="done"
        aria-label={showLabel ? undefined : label}
        {disabled}
        value={shown}
        style:width="{Math.min(Math.max(2, shown.length), 8) + 0.5}ch"
        onfocus={(event) => {
          draft = format(value);
          event.currentTarget.select();
        }}
        oninput={(event) => (draft = event.currentTarget.value)}
        onblur={commit}
        onkeydown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            draft = null;
            event.currentTarget.blur();
          }
        }}
      />
      {#if unit}<span class="unit" aria-hidden="true">{unit}</span>{/if}
    </div>
    <button
      type="button"
      class="step"
      aria-label="Aumenta {label}"
      disabled={disabled || value >= max}
      onclick={() => handleClick(1)}
      onpointerdown={() => startRepeat(1)}
      onpointerup={stopRepeat}
      onpointerleave={stopRepeat}
      onpointercancel={stopRepeat}
      oncontextmenu={(event) => event.preventDefault()}
    >
      <Icon name="plus" />
    </button>
  </div>
</div>

<style>
  .stepper {
    display: grid;
    gap: var(--space-2);
  }

  .label {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1);
    border-radius: var(--radius-lg);
    background: var(--fill);
  }

  .step {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-md);
    background: var(--raised);
    color: var(--text);
    font-size: 22px;
    transition: transform var(--duration-fast) var(--ease-out);
  }

  .step:active:not(:disabled) {
    transform: scale(0.92);
  }

  .step:disabled {
    color: var(--text-3);
    cursor: not-allowed;
  }

  /* Mai più stretto del numero: se manca spazio si vede subito, invece di tagliare il valore. */
  .value {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--space-1);
  }

  /* Largo quanto il numero (larghezza impostata sopra), così l'unità gli resta accanto. */
  input {
    min-width: 0;
    max-width: 100%;
    padding: 0;
    border: 0;
    background: none;
    font-size: 28px;
    font-weight: 700;
    text-align: center;
  }

  input:focus-visible {
    outline: none;
  }

  .row:has(input:focus-visible) {
    outline: 2px solid var(--accent-text);
    outline-offset: 2px;
  }

  .unit {
    color: var(--text-2);
    font-size: 15px;
    font-weight: 600;
  }

  .lg .step {
    width: var(--touch-large);
    height: var(--touch-large);
    font-size: 26px;
  }

  .lg input {
    font-size: 36px;
  }

  .disabled {
    opacity: 0.5;
  }
</style>
