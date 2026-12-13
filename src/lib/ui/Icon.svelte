<script lang="ts">
  import { type IconName, icons } from "./icons";

  interface Props {
    name: IconName;
    /** Lato in pixel; senza, l'icona è grande come il testo intorno. */
    size?: number;
    /** Testo per VoiceOver. Senza, l'icona è decorativa e viene ignorata. */
    label?: string;
    class?: string;
  }

  let { name, size, label, class: className = "" }: Props = $props();
</script>

<span
  class="icon {className}"
  style:--icon-size={size ? `${size}px` : undefined}
  role={label ? "img" : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : "true"}
>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG statici inclusi nell'app. -->
  {@html icons[name]}
</span>

<style>
  .icon {
    display: inline-flex;
    flex: none;
    width: var(--icon-size, 1em);
    height: var(--icon-size, 1em);
  }

  .icon :global(svg) {
    width: 100%;
    height: 100%;
  }
</style>
