<script lang="ts">
  import type { Exercise } from "../../lib/domain/types";

  interface Props {
    exercise: Exercise;
    /**
     * strip: le pose affiancate, ritagliate in 4:3 (la figura sta al centro);
     * full: intere, per il dettaglio; thumb: miniatura della prima, decorativa.
     */
    variant?: "strip" | "full" | "thumb";
  }

  let { exercise, variant = "strip" }: Props = $props();

  const base = import.meta.env.BASE_URL;
  const shown = $derived(variant === "thumb" ? exercise.images.slice(0, 1) : exercise.images);

  function altText(index: number): string {
    if (variant === "thumb") {
      return "";
    }
    if (exercise.images.length === 1) {
      return `${exercise.name}: esecuzione`;
    }
    return `${exercise.name}: ${index === 0 ? "posizione iniziale" : "posizione finale"}`;
  }
</script>

<div class="images {variant}" class:single={shown.length === 1}>
  {#each shown as path, index (path)}
    <img
      src="{base}{path}"
      alt={altText(index)}
      width="512"
      height="512"
      loading="lazy"
      decoding="async"
      draggable="false"
    />
  {/each}
</div>

<style>
  .images {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .single {
    grid-template-columns: minmax(0, 1fr);
  }

  .strip.single,
  .full.single {
    grid-template-columns: minmax(0, 50%);
    justify-content: center;
  }

  img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    background: #dcecf7;
    object-fit: cover;
    user-select: none;
  }

  .strip img {
    aspect-ratio: 4 / 3;
  }

  .thumb {
    width: 48px;
  }

  .thumb img {
    border-radius: var(--radius-sm);
  }
</style>
