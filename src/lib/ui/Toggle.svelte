<script lang="ts">
  interface Props {
    checked: boolean;
    /** Necessario se l'interruttore non è dentro un'etichetta (per esempio in ListRow). */
    label?: string;
    disabled?: boolean;
    onchange?: (checked: boolean) => void;
  }

  let { checked = $bindable(false), label, disabled = false, onchange }: Props = $props();
</script>

<input
  class="switch"
  type="checkbox"
  role="switch"
  aria-label={label}
  {disabled}
  bind:checked
  onchange={() => onchange?.(checked)}
/>

<style>
  .switch {
    position: relative;
    flex: none;
    width: 52px;
    height: 32px;
    margin: 0;
    border-radius: var(--radius-full);
    background: var(--fill-strong);
    box-shadow: inset 0 0 0 1px var(--control-border);
    cursor: pointer;
    appearance: none;
    transition:
      background-color var(--duration-base) var(--ease-out),
      box-shadow var(--duration-base) var(--ease-out);
  }

  .switch::before {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 2px 6px rgb(0 0 0 / 30%);
    content: "";
    transition: transform var(--duration-base) var(--ease-out);
  }

  .switch:checked {
    background: var(--accent);
    box-shadow: none;
  }

  .switch:checked::before {
    transform: translateX(20px);
  }

  .switch:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
</style>
