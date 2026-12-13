<script lang="ts">
  import type { Snippet } from "svelte";
  import IconButton from "./IconButton.svelte";
  import { lockScroll } from "./scroll-lock";
  import { sheetStack } from "./sheet-stack.svelte";

  interface Props {
    open: boolean;
    title: string;
    description?: string;
    /** Pulsante di chiusura in alto a destra. */
    closeButton?: boolean;
    /** Sempre alto quasi quanto lo schermo: non cambia altezza se il contenuto cambia (ricerche). */
    tall?: boolean;
    children?: Snippet;
    /** Pulsanti in fondo al foglio. */
    actions?: Snippet;
    /** Il foglio si è chiuso del tutto (anche toccando fuori o con Esc). */
    onclose?: () => void;
  }

  let {
    open = $bindable(false),
    title,
    description,
    closeButton = true,
    tall = false,
    children,
    actions,
    onclose,
  }: Props = $props();

  const id = $props.id();
  let dialog = $state<HTMLDialogElement>();
  let closing = $state(false);
  let pressedOnBackdrop = false;

  // I messaggi, a foglio aperto, compaiono dentro il foglio: sopra il foglio se c'è spazio,
  // altrimenti sopra i suoi pulsanti in fondo, per non coprire i comandi.
  let viewportHeight = $state(0);
  let panelHeight = $state(0);
  let footerHeight = $state(0);
  const toastOffset = $derived(
    viewportHeight - panelHeight >= 160
      ? `${panelHeight}px`
      : `calc(${footerHeight}px + max(var(--space-5), env(safe-area-inset-bottom)))`,
  );

  $effect(() => {
    const element = dialog;
    if (!element) {
      return;
    }
    if (open) {
      closing = false;
      if (!element.open) {
        element.showModal();
        element.querySelector<HTMLElement>("[data-autofocus]")?.focus();
      }
      sheetStack.push(element);
      const unlock = lockScroll();
      // Anche durante l'animazione di chiusura il foglio non è più quello "in cima".
      return () => {
        unlock();
        sheetStack.remove(element);
      };
    }
    if (element.open && !closing) {
      closeWithAnimation(element);
    }
  });

  function closeWithAnimation(element: HTMLDialogElement): void {
    const duration = Number.parseFloat(getComputedStyle(element).getPropertyValue("--duration-slow")) || 0;
    closing = true;
    setTimeout(() => {
      closing = false;
      if (!open && element.open) {
        element.close();
      }
    }, duration);
  }
</script>

<svelte:window bind:innerHeight={viewportHeight} />

<dialog
  bind:this={dialog}
  style:--toast-offset={toastOffset}
  class="sheet"
  class:closing
  class:tall
  aria-labelledby="{id}-title"
  aria-describedby={description ? `${id}-description` : undefined}
  oncancel={(event) => {
    event.preventDefault();
    open = false;
  }}
  onclose={() => {
    open = false;
    onclose?.();
  }}
  onpointerdown={(event) => (pressedOnBackdrop = event.target === dialog)}
  onclick={(event) => {
    if (pressedOnBackdrop && event.target === dialog) {
      open = false;
    }
    pressedOnBackdrop = false;
  }}
>
  <div class="panel" bind:offsetHeight={panelHeight}>
    <header class="header">
      <div class="heading">
        <h2 id="{id}-title" class="title">{title}</h2>
        {#if description}<p id="{id}-description" class="description">{description}</p>{/if}
      </div>
      {#if closeButton}
        <IconButton icon="x" label="Chiudi" variant="filled" size="sm" onclick={() => (open = false)} />
      {/if}
    </header>
    {#if children}
      <div class="body">{@render children()}</div>
    {/if}
    {#if actions}
      <footer class="actions" bind:offsetHeight={footerHeight}>{@render actions()}</footer>
    {/if}
  </div>
</dialog>

<style>
  .sheet {
    width: 100%;
    max-width: var(--content-max);
    max-height: calc(100dvh - env(safe-area-inset-top) - var(--space-6));
    margin: auto auto 0;
    padding: 0;
    overflow: visible;
    border: 0;
    background: transparent;
    color: var(--text);
  }

  .sheet.tall {
    height: calc(100dvh - env(safe-area-inset-top) - var(--space-6));
  }

  .tall .panel {
    height: 100%;
  }

  .tall .body {
    flex: 1;
  }

  .sheet::backdrop {
    background: var(--scrim);
    animation: fade-in var(--duration-slow) var(--ease-out);
  }

  .panel {
    display: flex;
    flex-direction: column;
    max-height: inherit;
    padding-bottom: max(var(--space-5), env(safe-area-inset-bottom));
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
    background: var(--raised);
    box-shadow: var(--shadow-raised);
    animation: slide-up var(--duration-slow) var(--ease-out);
  }

  .closing .panel {
    animation: slide-down var(--duration-slow) var(--ease-out) forwards;
  }

  .closing::backdrop {
    animation: fade-out var(--duration-slow) var(--ease-out) forwards;
  }

  .header {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: var(--space-5) var(--space-5) var(--space-3);
  }

  .heading {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
    padding-top: 2px;
  }

  .title {
    font-size: 21px;
    font-weight: 750;
    letter-spacing: -0.02em;
    line-height: 1.2;
  }

  .description {
    color: var(--text-2);
    font-size: 15px;
    line-height: 1.45;
  }

  .body {
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-2) var(--space-5) var(--space-3);
  }

  .actions {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-5) 0;
  }

  @keyframes slide-up {
    from {
      transform: translateY(100%);
    }
  }

  @keyframes slide-down {
    to {
      transform: translateY(100%);
    }
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }

  @keyframes fade-out {
    to {
      opacity: 0;
    }
  }
</style>
