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
    /** stacked: numero grande sopra, − e + larghi sotto, per il pannello dell'allenamento. */
    layout?: "inline" | "stacked";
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
    layout = "inline",
    disabled = false,
    onchange,
  }: Props = $props();

  const id = $props.id();
  const range = $derived({ min, max, step, decimals });
  let draft = $state<string | null>(null);
  const shown = $derived(draft ?? format(value));
  /** Larghezza del numero in cifre: virgola e due punti ne occupano mezza. */
  const digits = $derived(Math.max(1, shown.length - (shown.match(/[,.:]/g)?.length ?? 0) / 2));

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

<div class="stepper {size} {layout}" class:disabled>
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
    <!-- Tutto lo spazio tra i pulsanti porta al campo, non solo il numero. -->
    <label class="value">
      <span class="number figure" data-text={shown} style:--digits={digits}>
        <input
          {id}
          type="text"
          inputmode="decimal"
          autocomplete="off"
          enterkeyhint="done"
          aria-label={showLabel ? undefined : label}
          {disabled}
          value={shown}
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
      </span>
      {#if unit}<span class="unit" aria-hidden="true">{unit}</span>{/if}
    </label>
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

  .value {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--space-1);
  }

  /*
   * Il campo sta sopra una copia nascosta del numero, che gli dà la larghezza giusta:
   * così l'unità resta accanto e il valore non si taglia mai.
   */
  .number {
    position: relative;
    min-width: 1.2ch;
    font-size: 28px;
    font-weight: 700;
  }

  .number::after {
    padding: 0 0.06em;
    visibility: hidden;
    white-space: pre;
    content: attr(data-text);
  }

  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: none;
    letter-spacing: inherit;
    text-align: center;
    -webkit-user-select: text;
    user-select: text;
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

  .lg .number {
    font-size: 36px;
  }

  /* Il numero si legge da lontano; i pulsanti prendono tutta la larghezza, sempre nello stesso punto. */
  .stacked .row {
    grid-template: "value value" 48px "minus plus" 48px / minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-2) 6px;
    padding: 0;
    background: none;
  }

  .stacked .value {
    grid-area: value;
    border-radius: var(--radius-md);
    container-type: inline-size;
  }

  .stacked .step {
    grid-area: minus;
    width: 100%;
    background: var(--fill);
  }

  .stacked .value + .step {
    grid-area: plus;
  }

  /* "142,25" si rimpicciolisce quanto basta per stare nella colonna, con l'unità accanto. */
  .stacked .number {
    font-size: min(46px, calc((100cqw - 28px) / (var(--digits) * 0.64 + 0.12)));
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 48px;
  }

  .stacked .unit {
    font-size: 17px;
  }

  .stacked .row:has(input:focus-visible) {
    outline: none;
  }

  .stacked .value:has(input:focus-visible) {
    outline: 2px solid var(--accent-text);
    outline-offset: 2px;
  }

  .disabled {
    opacity: 0.5;
  }
</style>
