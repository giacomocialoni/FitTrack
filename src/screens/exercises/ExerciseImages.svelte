<script lang="ts" module>
  import type { PosePlayback } from "./poses";

  /** Il pulsante sopra le immagini decide per tutti gli esercizi, finché l'app resta aperta. */
  const playback = $state<{ choice: PosePlayback }>({ choice: "auto" });
</script>

<script lang="ts">
  import type { Exercise } from "../../lib/domain/types";
  import Icon from "../../lib/ui/Icon.svelte";
  import { reducedMotion } from "../../lib/ui/motion.svelte";
  import { poseAnimation } from "./poses";

  interface Props {
    exercise: Exercise;
    /**
     * strip: per l'allenamento, ritagliata in 4:3 (la figura sta al centro);
     * full: intera, per il dettaglio; thumb: miniatura della prima posa, decorativa.
     */
    variant?: "strip" | "full" | "thumb";
    /** Se c'è, le immagini sono un pulsante: per esempio, aprono la tecnica. */
    action?: { label: string; run: () => void };
  }

  let { exercise, variant = "strip", action }: Props = $props();

  const base = import.meta.env.BASE_URL;
  const shown = $derived(variant === "thumb" ? exercise.images.slice(0, 1) : exercise.images);
  const animation = $derived(
    variant === "thumb" ? "none" : poseAnimation(exercise.images.length, playback.choice, reducedMotion.current),
  );

  function togglePlayback(): void {
    playback.choice = animation === "playing" ? "pause" : "play";
  }

  function altText(index: number): string {
    if (variant === "thumb" || action) {
      return "";
    }
    if (exercise.images.length === 1) {
      return `${exercise.name}: esecuzione`;
    }
    return `${exercise.name}: ${index === 0 ? "posizione iniziale" : "posizione finale"}`;
  }
</script>

{#snippet pictures()}
  {#if animation === "playing"}
    <div
      class="stage {variant}"
      role={action ? undefined : "img"}
      aria-label={action ? undefined : `${exercise.name}: animazione dalla posizione iniziale a quella finale`}
    >
      <div class="frame">
        {#each shown as path, index (path)}
          <img
            class:second={index === 1}
            src="{base}{path}"
            alt=""
            width="512"
            height="512"
            loading="lazy"
            decoding="async"
            draggable="false"
          />
        {/each}
      </div>
    </div>
  {:else}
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
  {/if}
{/snippet}

{#if variant === "thumb"}
  {@render pictures()}
{:else}
  <div class="exercise-images">
    {#if action}
      <button type="button" class="action" aria-label={action.label} onclick={action.run}>
        {@render pictures()}
      </button>
    {:else}
      {@render pictures()}
    {/if}
    {#if animation !== "none"}
      <button
        type="button"
        class="playback"
        aria-label={animation === "playing" ? "Ferma l'animazione" : "Avvia l'animazione"}
        onclick={togglePlayback}
      >
        <Icon name={animation === "playing" ? "pause-fill" : "play-fill"} />
      </button>
    {/if}
  </div>
{/if}

<style>
  .exercise-images {
    position: relative;
  }

  .action {
    display: block;
    width: 100%;
    border-radius: var(--radius-md);
  }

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

  /* Il fondo, mentre l'immagine si carica, è il colore medio dei fondi delle pose. */
  img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    background: #d9f1fc;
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

  /* Le pose che si alternano stanno al centro di una fascia larga quanto lo schermo. */
  .stage {
    position: relative;
    overflow: hidden;
    border-radius: var(--radius-md);
    background: #d9f1fc;
  }

  /* Alta come le due pose affiancate: il resto della schermata non si sposta. */
  .stage.strip {
    aspect-ratio: 8 / 3;
  }

  .stage.full {
    aspect-ratio: 3 / 2;
  }

  /* I fondi delle pose variano di poco: i bordi sfumano in quello della fascia. */
  .frame {
    position: absolute;
    top: 0;
    left: 50%;
    height: 100%;
    aspect-ratio: 4 / 3;
    translate: -50% 0;
    mask-image: linear-gradient(to right, transparent, #000 4%, #000 96%, transparent);
  }

  .full .frame {
    aspect-ratio: 1;
  }

  .stage img {
    position: absolute;
    inset: 0;
    height: 100%;
    border-radius: 0;
    background: none;
    aspect-ratio: auto;
  }

  /* Inizio e picco si alternano: circa un secondo ciascuno, con una breve dissolvenza. */
  .second {
    animation: pose-swap 2.8s ease-in-out infinite;
  }

  /* Fatta partire con il pulsante, l'animazione gira anche con «Riduci movimento». */
  @media (prefers-reduced-motion: reduce) {
    .second {
      animation-duration: 2.8s !important;
      animation-iteration-count: infinite !important;
    }
  }

  @keyframes pose-swap {
    0%,
    38% {
      opacity: 0;
    }

    50%,
    88% {
      opacity: 1;
    }

    100% {
      opacity: 0;
    }
  }

  .playback {
    position: absolute;
    right: var(--space-2);
    bottom: var(--space-2);
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: var(--radius-full);
    background: rgb(12 13 15 / 62%);
    color: #ffffff;
    font-size: 15px;
  }

  /* Piccolo da vedere, ma con un'area di tocco di 44 px. */
  .playback::after {
    position: absolute;
    inset: -6px;
    content: "";
  }
</style>
