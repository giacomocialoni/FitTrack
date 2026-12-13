<script lang="ts">
  interface Props {
    /** Avanzamento da 0 a 1. */
    value: number;
    /** Nome per VoiceOver, per esempio "Serie completate". */
    label: string;
    /** Testo letto da VoiceOver al posto della percentuale, per esempio "8 su 18". */
    valueText?: string;
    size?: "sm" | "md";
    tone?: "accent" | "success" | "warning";
  }

  let { value, label, valueText, size = "md", tone = "accent" }: Props = $props();

  const fraction = $derived(Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)));
</script>

<div
  class="progress {size} {tone}"
  role="progressbar"
  aria-label={label}
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={Math.round(fraction * 100)}
  aria-valuetext={valueText}
>
  <span class="fill" style:width="{fraction * 100}%"></span>
</div>

<style>
  .progress {
    --tone: var(--accent);
    --track: var(--ring-track);
    overflow: hidden;
    height: 8px;
    border-radius: var(--radius-full);
    background: var(--track);
  }

  .sm {
    height: 4px;
  }

  .success {
    --tone: var(--success);
    --track: color-mix(in srgb, var(--success) 20%, transparent);
  }

  .warning {
    --tone: var(--warning);
    --track: color-mix(in srgb, var(--warning) 20%, transparent);
  }

  .fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--tone);
    transition: width var(--duration-slow) var(--ease-out);
  }
</style>
