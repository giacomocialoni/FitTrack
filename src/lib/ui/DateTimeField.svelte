<script lang="ts">
  import { parseDateTimeInput, toDateTimeInput } from "../domain/dates";

  interface Props {
    /** Data e ora scelte, in ora locale. */
    value: Date;
    label: string;
    /** Limite massimo, per esempio adesso per una misura già fatta. */
    max?: Date;
    hint?: string;
    error?: string;
    disabled?: boolean;
    onchange?: (value: Date) => void;
  }

  let { value = $bindable(), label, max, hint, error, disabled = false, onchange }: Props = $props();

  const id = $props.id();
  const describedBy = $derived(error ? `${id}-error` : hint ? `${id}-hint` : undefined);

  function change(event: Event & { currentTarget: HTMLInputElement }): void {
    const parsed = parseDateTimeInput(event.currentTarget.value);
    if (parsed === null) {
      // Valore cancellato o incompleto: il campo torna a quello precedente.
      event.currentTarget.value = toDateTimeInput(value);
      return;
    }
    value = parsed;
    onchange?.(parsed);
  }
</script>

<div class="field" class:invalid={!!error}>
  <label for={id}>{label}</label>
  <input
    {id}
    type="datetime-local"
    value={toDateTimeInput(value)}
    max={max ? toDateTimeInput(max) : undefined}
    {disabled}
    aria-invalid={error ? "true" : undefined}
    aria-describedby={describedBy}
    onchange={change}
  />
  {#if error}
    <p id="{id}-error" class="message error">{error}</p>
  {:else if hint}
    <p id="{id}-hint" class="message">{hint}</p>
  {/if}
</div>

<style>
  .field {
    display: grid;
    gap: var(--space-2);
  }

  label {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  input {
    display: block;
    width: 100%;
    min-width: 0;
    min-height: 48px;
    margin: 0;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--control-border);
    border-radius: var(--radius-md);
    background: var(--card);
    /* Almeno 16 px: su iPhone un carattere più piccolo fa zoomare la pagina. */
    font-size: 17px;
    text-align: left;
    -webkit-appearance: none;
    appearance: none;
    transition: border-color var(--duration-fast) var(--ease-out);
  }

  /* Su iPhone il valore sta altrimenti al centro, e il campo vuoto si schiaccia. */
  input::-webkit-date-and-time-value {
    min-height: 1.4em;
    text-align: left;
  }

  input:focus-visible {
    border-color: var(--accent);
    outline: 1px solid var(--accent);
    outline-offset: 0;
  }

  input:disabled {
    opacity: 0.5;
  }

  .invalid input {
    border-color: var(--danger);
  }

  .message {
    color: var(--text-2);
    font-size: 14px;
  }

  .error {
    color: var(--danger);
  }
</style>
