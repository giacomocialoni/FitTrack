<script lang="ts">
  import { router } from "../state/router.svelte";
  import type { TabName } from "../state/routes";
  import Icon from "../ui/Icon.svelte";
  import type { IconName } from "../ui/icons";

  const items: { tab: TabName; label: string; icon: IconName; selectedIcon: IconName }[] = [
    { tab: "home", label: "Home", icon: "house", selectedIcon: "house-fill" },
    { tab: "workout", label: "Workout", icon: "barbell", selectedIcon: "barbell-fill" },
    { tab: "stats", label: "Stats", icon: "chart-bar", selectedIcon: "chart-bar-fill" },
  ];
</script>

<nav class="tabbar" aria-label="Sezioni">
  <ul>
    {#each items as item (item.tab)}
      {@const selected = router.tab === item.tab}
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
          <span class="pill"><Icon name={selected ? item.selectedIcon : item.icon} /></span>
          <span class="label">{item.label}</span>
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  .tabbar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 40;
    padding-bottom: env(safe-area-inset-bottom);
    border-top: 1px solid var(--separator);
    background: var(--bar);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    backdrop-filter: saturate(180%) blur(20px);
  }

  /* Nell'app installata su iPhone, dopo la chiusura della tastiera Safari può lasciare il fondo
     della finestra più in alto del dovuto: gli elementi ancorati a «bottom» restano a metà
     schermo. Li ancoriamo invece all'altezza intera dello schermo, che la tastiera non cambia. */
  @media (display-mode: standalone) {
    .tabbar {
      top: 100lvh;
      bottom: auto;
      translate: 0 -100%;
    }
  }

  ul {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    max-width: var(--content-max);
    height: var(--tabbar-height);
    margin: 0 auto;
  }

  a {
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 2px;
    height: 100%;
    color: var(--text-2);
    transition: color var(--duration-base) var(--ease-out);
  }

  a:focus-visible {
    outline-offset: -4px;
    border-radius: var(--radius-md);
  }

  .pill {
    display: grid;
    place-items: center;
    width: 56px;
    height: 30px;
    border-radius: var(--radius-full);
    font-size: 23px;
    transition:
      background-color var(--duration-base) var(--ease-out),
      color var(--duration-base) var(--ease-out);
  }

  .label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .selected {
    color: var(--text);
  }

  .selected .pill {
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  a:active .pill {
    transform: scale(0.94);
  }
</style>
