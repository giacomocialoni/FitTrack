<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** Avanzamento da 0 a 1; oltre 1 l'anello resta pieno. */
    value: number;
    /** Descrizione per VoiceOver, per esempio "2 allenamenti su 3". Senza, l'anello è decorativo. */
    label?: string;
    size?: number;
    thickness?: number;
    tone?: "accent" | "success";
    /** Contenuto al centro (decorativo: VoiceOver legge `label`). */
    children?: Snippet;
  }

  let { value, label, size = 132, thickness = 12, tone = "accent", children }: Props = $props();

  const radius = $derived((size - thickness) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const fraction = $derived(Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)));
</script>

<div
  class="ring"
  role={label ? "img" : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : "true"}
  style:width="{size}px"
  style:height="{size}px"
>
  <svg viewBox="0 0 {size} {size}" aria-hidden="true">
    <circle class="track" cx={size / 2} cy={size / 2} r={radius} stroke-width={thickness} />
    {#if fraction > 0}
      <circle
        class="progress {tone}"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke-width={thickness}
        stroke-dasharray={circumference}
        style:--circumference={circumference}
        style:stroke-dashoffset={circumference * (1 - fraction)}
        transform="rotate(-90 {size / 2} {size / 2})"
      />
    {/if}
  </svg>
  {#if children}
    <div class="center" aria-hidden="true">{@render children()}</div>
  {/if}
</div>

<style>
  .ring {
    position: relative;
    flex: none;
  }

  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  circle {
    fill: none;
  }

  .track {
    stroke: var(--ring-track);
  }

  .progress {
    stroke: var(--accent);
    stroke-linecap: round;
    transition: stroke-dashoffset var(--duration-slow) var(--ease-out);
  }

  @starting-style {
    .progress {
      stroke-dashoffset: var(--circumference);
    }
  }

  .progress.success {
    stroke: var(--success);
  }

  .center {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    text-align: center;
  }
</style>
