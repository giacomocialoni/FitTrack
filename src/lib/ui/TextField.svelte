<script lang="ts">
  interface Props {
    value: string;
    label: string;
    placeholder?: string;
    /** Area di testo su più righe, per esempio per le note. */
    multiline?: boolean;
    rows?: number;
    /** Lunghezza massima: mostra anche il contatore dei caratteri. */
    maxlength?: number;
    hint?: string;
    error?: string;
    inputmode?: "text" | "search" | "decimal" | "numeric";
    autocomplete?: HTMLInputElement["autocomplete"];
    disabled?: boolean;
    oninput?: (value: string) => void;
    onchange?: (value: string) => void;
  }

  let {
    value = $bindable(),
    label,
    placeholder,
    multiline = false,
    rows = 4,
    maxlength,
    hint,
    error,
    inputmode = "text",
    autocomplete = "off",
    disabled = false,
    oninput,
    onchange,
  }: Props = $props();

  const id = $props.id();
  const describedBy = $derived(
    [error ? `${id}-error` : hint ? `${id}-hint` : null, maxlength ? `${id}-count` : null]
      .filter(Boolean)
      .join(" ") || undefined,
  );
</script>

<div class="field" class:invalid={!!error}>
  <label for={id}>{label}</label>
  {#if multiline}
    <textarea
      {id}
      {rows}
      {placeholder}
      {maxlength}
      {disabled}
      aria-invalid={error ? "true" : undefined}
      aria-describedby={describedBy}
      bind:value
      oninput={() => oninput?.(value)}
      onchange={() => onchange?.(value)}
    ></textarea>
  {:else}
    <input
      {id}
      type="text"
      {placeholder}
      {maxlength}
      {inputmode}
      {autocomplete}
      {disabled}
      enterkeyhint="done"
      aria-invalid={error ? "true" : undefined}
      aria-describedby={describedBy}
      bind:value
      oninput={() => oninput?.(value)}
      onchange={() => onchange?.(value)}
    />
  {/if}
  {#if error || hint || maxlength}
    <div class="below">
      {#if error}
        <p id="{id}-error" class="message error">{error}</p>
      {:else if hint}
        <p id="{id}-hint" class="message">{hint}</p>
      {/if}
      {#if maxlength}
        <p id="{id}-count" class="count num" aria-label="{value.length} caratteri su {maxlength}">
          {value.length}/{maxlength}
        </p>
      {/if}
    </div>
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

  input,
  textarea {
    width: 100%;
    min-height: 48px;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--control-border);
    border-radius: var(--radius-md);
    background: var(--card);
    /* Almeno 16 px: su iPhone un carattere più piccolo fa zoomare la pagina. */
    font-size: 17px;
    transition: border-color var(--duration-fast) var(--ease-out);
  }

  textarea {
    resize: vertical;
    line-height: 1.45;
  }

  input::placeholder,
  textarea::placeholder {
    color: var(--text-3);
  }

  input:focus-visible,
  textarea:focus-visible {
    border-color: var(--accent);
    outline: 1px solid var(--accent);
    outline-offset: 0;
  }

  input:disabled,
  textarea:disabled {
    opacity: 0.5;
  }

  .invalid input,
  .invalid textarea {
    border-color: var(--danger);
  }

  .below {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .message {
    color: var(--text-2);
    font-size: 14px;
  }

  .error {
    color: var(--danger);
  }

  .count {
    margin-left: auto;
    color: var(--text-2);
    font-size: 13px;
  }
</style>
