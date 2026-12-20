<script lang="ts">
  import { untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { sessionProgress } from "../domain/timers";
  import type { Session } from "../domain/types";
  import { clock } from "../state/clock.svelte";
  import { router } from "../state/router.svelte";
  import type { TabName } from "../state/routes";
  import { tabBar } from "../state/tabbar.svelte";
  import Icon from "../ui/Icon.svelte";
  import type { IconName } from "../ui/icons";
  import { motion } from "../ui/motion.svelte";
  import Ring from "../ui/Ring.svelte";

  interface Props {
    /** Allenamento attivo: intorno all'icona Workout scorre il recupero, o la serie a tempo. */
    session: Session | null;
  }

  let { session }: Props = $props();

  const items: { tab: TabName; label: string; icon: IconName; selectedIcon: IconName }[] = [
    { tab: "home", label: "Home", icon: "house", selectedIcon: "house-fill" },
    { tab: "workout", label: "Workout", icon: "barbell", selectedIcon: "barbell-fill" },
    { tab: "stats", label: "Stats", icon: "chart-bar", selectedIcon: "chart-bar-fill" },
  ];

  const index = $derived(items.findIndex((item) => item.tab === router.tab));
  // L'orologio scorre solo durante un allenamento.
  const progress = $derived(session ? sessionProgress(session, clock.now) : null);

  // Ogni cambio di schermata la riporta intera.
  $effect(() => {
    void router.route;
    untrack(() => tabBar.reset());
  });

  // Scorrendo in giù si rimpicciolisce: al massimo una lettura per fotogramma.
  $effect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame !== 0) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        tabBar.scrolled(window.scrollY, document.documentElement.scrollHeight - window.innerHeight);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  });

  /** L'icona appena scelta si stringe, supera di poco la sua misura e si assesta. */
  function pop(_node: Element, { active }: { active: boolean }) {
    const duration = motion(380);
    return active && duration > 0 ? { duration, css: (t: number) => `transform: scale(${popScale(t)})` } : {};
  }

  function popScale(t: number): number {
    if (t < 0.4) {
      return 0.8 + 0.32 * (1 - (1 - t / 0.4) ** 2);
    }
    const p = (t - 0.4) / 0.6;
    return 1.12 - 0.12 * p * p * (3 - 2 * p);
  }
</script>

<nav class="tabbar" class:compact={tabBar.compact} style:--index={index} aria-label="Sezioni">
  <span class="indicator" aria-hidden="true"></span>
  <ul>
    {#each items as item (item.tab)}
      {@const selected = router.tab === item.tab}
      {@const ring = item.tab === "workout" ? progress : null}
      <li>
        <a
          href="#/{item.tab}"
          class:selected
          aria-current={selected && router.route.name === item.tab ? "page" : undefined}
          onclick={(event) => {
            event.preventDefault();
            router.navigate({ name: item.tab });
          }}
        >
          <div class="icon" class:ringed={ring !== null}>
            {#key selected}
              <span class="glyph" in:pop={{ active: selected }}>
                <Icon name={selected ? item.selectedIcon : item.icon} />
              </span>
            {/key}
            {#if ring !== null}
              <span class="ring" transition:fade={{ duration: motion(160) }}>
                <Ring value={ring} size={30} thickness={2.25} />
              </span>
            {/if}
          </div>
          <span class="label">{item.label}</span>
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  /* Capsula di vetro staccata dai bordi; compatta, più bassa e stretta, con le sole icone. */
  .tabbar {
    --inset: 4px;
    --compact-width: 216px;

    position: fixed;
    right: var(--space-4);
    bottom: var(--tabbar-gap);
    left: var(--space-4);
    z-index: 40;
    max-width: var(--tabbar-max);
    height: var(--tabbar-height);
    margin: 0 auto;
    /* Solo ai lati: in altezza le voci occupano tutta la capsula, per un'area di tocco piena. */
    padding: 0 var(--inset);
    border-radius: var(--radius-full);
    background: var(--bar-float);
    box-shadow:
      inset 0 0 0 1px var(--bar-float-border),
      var(--shadow-float);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    backdrop-filter: saturate(180%) blur(20px);
    transition:
      left var(--duration-spring) var(--ease-spring),
      right var(--duration-spring) var(--ease-spring),
      height var(--duration-spring) var(--ease-spring);
  }

  .tabbar.compact {
    right: calc(50% - var(--compact-width) / 2);
    left: calc(50% - var(--compact-width) / 2);
    height: var(--tabbar-compact-height);
  }

  /* Nell'app installata su iPhone, dopo la chiusura della tastiera Safari può lasciare il fondo
     della finestra più in alto del dovuto: gli elementi ancorati a «bottom» restano a metà
     schermo. Li ancoriamo invece all'altezza intera dello schermo, che la tastiera non cambia;
     il bordo inferiore resta comunque a --tabbar-gap dal fondo, anche mentre l'altezza cambia. */
  @media (display-mode: standalone) {
    .tabbar {
      top: calc(100lvh - var(--tabbar-gap));
      bottom: auto;
      translate: 0 -100%;
    }
  }

  /* Pillola della sezione scelta: una sola, che scivola da una voce all'altra. */
  .indicator {
    position: absolute;
    top: var(--inset);
    bottom: var(--inset);
    left: var(--inset);
    width: calc((100% - 2 * var(--inset)) / 3);
    border-radius: var(--radius-full);
    background: var(--accent-soft);
    transform: translateX(calc(var(--index) * 100%));
    transition: transform var(--duration-spring) var(--ease-spring);
  }

  ul {
    position: relative;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    height: 100%;
  }

  a {
    display: grid;
    align-content: center;
    justify-items: center;
    height: 100%;
    border-radius: var(--radius-full);
    color: var(--text-2);
    transition: color var(--duration-base) var(--ease-out);
  }

  a:focus-visible {
    outline-offset: -2px;
  }

  .selected {
    color: var(--text);
  }

  .icon {
    position: relative;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    font-size: 24px;
    transition: transform var(--duration-fast) var(--ease-out);
  }

  .selected .icon {
    color: var(--accent-text);
  }

  a:active .icon {
    transform: scale(0.88);
  }

  .glyph {
    display: grid;
    transition: scale var(--duration-base) var(--ease-out);
  }

  /* Dentro l'anello l'icona si fa un po' più piccola, per restare staccata dal bordo. */
  .ringed .glyph {
    scale: 0.8;
  }

  .ring {
    position: absolute;
    top: 50%;
    left: 50%;
    display: grid;
    translate: -50% -50%;
  }

  .label {
    max-height: 13px;
    margin-top: 4px;
    overflow: hidden;
    font-size: 11px;
    font-weight: 600;
    line-height: 13px;
    letter-spacing: 0.01em;
    transition:
      opacity var(--duration-base) var(--ease-out),
      max-height var(--duration-spring) var(--ease-spring),
      margin-top var(--duration-spring) var(--ease-spring);
  }

  /* Il nome resta per VoiceOver anche quando non si vede. */
  .compact .label {
    max-height: 0;
    margin-top: 0;
    opacity: 0;
  }
</style>
