<script lang="ts">
  import { type PlanCategory, planCategoryLabels } from "../domain/types";

  interface Props {
    category: PlanCategory;
    /** Lato dell'icona in pixel. */
    size?: number;
    /** Riquadro colorato intorno all'icona. */
    tile?: boolean;
    /** Se vero, VoiceOver legge il nome della categoria. */
    labelled?: boolean;
  }

  let { category, size = 24, tile = false, labelled = false }: Props = $props();

  // Icone delle schede: un unico file SVG con un simbolo per categoria (licenze nel file).
  const sprite = `${import.meta.env.BASE_URL}icons/workout-icons.svg`;
</script>

<span
  class="category"
  class:tile
  style:--size="{size}px"
  role={labelled ? "img" : undefined}
  aria-label={labelled ? planCategoryLabels[category] : undefined}
  aria-hidden={labelled ? undefined : "true"}
>
  <svg viewBox="0 0 24 24"><use href="{sprite}#icon-{category}" /></svg>
</span>

<style>
  .category {
    --icon-stroke: 1.75;
    display: inline-grid;
    flex: none;
    place-items: center;
    color: inherit;
  }

  svg {
    width: var(--size);
    height: var(--size);
  }

  .tile {
    width: calc(var(--size) * 1.75);
    height: calc(var(--size) * 1.75);
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    color: var(--accent-text);
  }
</style>
