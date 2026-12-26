<script lang="ts">
  import { reducedMotion } from "./motion.svelte";

  interface Props {
    /** Da dove partono, in pixel dal centro: il bordo dell'anello. */
    radius: number;
  }

  let { radius }: Props = $props();

  // Posizioni scelte e non casuali: lo scoppio è sempre lo stesso, quindi si può controllare.
  // Ogni colore ha una scia lunga, una media e una corta, così nessuno sta sempre più lontano.
  const long = { distance: 66, length: 24 };
  const medium = { distance: 52, length: 18 };
  const short = { distance: 38, length: 13 };
  const half = [
    { tone: "accent", ...long },
    { tone: "warning", ...short },
    { tone: "success", ...medium },
    { tone: "accent", ...short },
    { tone: "warning", ...medium },
    { tone: "success", ...long },
    { tone: "accent", ...medium },
    { tone: "warning", ...long },
    { tone: "success", ...short },
  ];
  const sparks = [...half, ...half].map((spark, index) => ({
    ...spark,
    // Una ogni 20 gradi, con un piccolo scarto: troppo regolare sembrerebbe un sole.
    angle: index * 20 + (index % 2 === 0 ? 0 : 5),
  }));
</script>

<!-- Scoppio breve per i traguardi, al centro del contenitore. Con "Riduci movimento" non c'è. -->
{#if !reducedMotion.current}
  <span class="sparks" style:--radius="{radius}px" aria-hidden="true">
    {#each sparks as spark (spark.angle)}
      <span
        class="spark"
        style:--angle="{spark.angle}deg"
        style:--distance="{spark.distance}px"
        style:--length="{spark.length}px"
        style:--tone="var(--{spark.tone})"
      ></span>
    {/each}
  </span>
{/if}

<style>
  .sparks {
    position: absolute;
    top: 50%;
    left: 50%;
    pointer-events: none;
  }

  /* Un punto al centro dell'anello, girato verso la sua direzione: la scia corre lungo quella. */
  .spark {
    position: absolute;
    transform: rotate(var(--angle));
  }

  /* La scia esce dal bordo dell'anello, si allunga e poi la coda raggiunge la testa. */
  .spark::before {
    position: absolute;
    top: -2px;
    left: 0;
    width: var(--length);
    height: 4px;
    border-radius: var(--radius-full);
    background: var(--tone);
    transform-origin: 100% 50%;
    /* Parte quando l'anello che le contiene è quasi chiuso, e aspetta con lui. */
    animation: burst 700ms calc(var(--duration-draw) * 0.6) var(--draw-state, running) both;
    content: "";
  }

  @keyframes burst {
    from {
      opacity: 0;
      transform: translateX(calc(var(--radius) - var(--length))) scaleX(0);
      animation-timing-function: cubic-bezier(0.3, 0.7, 0.5, 1);
    }

    8% {
      opacity: 1;
    }

    40% {
      opacity: 1;
      transform: translateX(calc(var(--radius) + var(--distance) * 0.72 - var(--length))) scaleX(1);
      animation-timing-function: cubic-bezier(0.2, 0.6, 0.4, 1);
    }

    to {
      opacity: 0;
      transform: translateX(calc(var(--radius) + var(--distance) - var(--length))) scaleX(0);
    }
  }
</style>
