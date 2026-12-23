<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import Icon from "./Icon.svelte";
  import { motion } from "./motion.svelte";
  import { sheetStack } from "./sheet-stack.svelte";
  import { toaster } from "./toast.svelte";

  let container = $state<HTMLDivElement>();
  /** Il posto del contenitore nella pagina, per rimettercelo quando non ci sono fogli aperti. */
  const home = document.createComment("toasts");

  // Un foglio aperto è modale: copre la pagina e la rende inerte. I messaggi si spostano
  // dentro il foglio in cima, così si vedono e il loro pulsante ("Annulla") si può toccare.
  $effect(() => {
    const element = container;
    if (!element) {
      return;
    }
    if (!home.isConnected) {
      element.before(home);
    }
    const sheet = sheetStack.top;
    if (sheet) {
      if (element.parentNode !== sheet) {
        sheet.append(element);
      }
    } else if (element.previousSibling !== home) {
      home.after(element);
    }
  });
</script>

<div class="toasts" role="status" aria-live="polite" bind:this={container}>
  {#each toaster.items as toast (toast.id)}
    <div
      class="toast"
      class:compact={toast.compact}
      class:scoped={toast.scope !== undefined}
      in:fly={{ y: toast.compact ? 12 : 24, duration: motion(toast.compact ? 180 : 220) }}
      out:fade={{ duration: motion(160) }}
    >
      {#if toast.tone === "success"}
        <span class="icon success"><Icon name="check-circle-fill" /></span>
      {:else if toast.tone === "danger"}
        <span class="icon danger"><Icon name="warning-circle" /></span>
      {/if}
      <p class="message">{toast.message}</p>
      {#if toast.action}
        {@const action = toast.action}
        <button
          type="button"
          class="action"
          onclick={() => {
            action.run();
            toaster.dismiss(toast.id);
          }}
        >
          {action.label}
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    right: 0;
    /* Dentro un foglio aperto vale la sua posizione (--toast-offset), altrimenti sopra le barre. */
    bottom: calc(var(--toast-offset, var(--chrome-bottom, env(safe-area-inset-bottom))) + var(--space-3));
    left: 0;
    z-index: 60;
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-4);
    pointer-events: none;
  }

  /* Ancorato all'altezza intera dello schermo: vedi TabBar.svelte. */
  @media (display-mode: standalone) {
    .toasts {
      top: calc(100lvh - var(--toast-offset, var(--chrome-bottom, env(safe-area-inset-bottom))) - var(--space-3));
      bottom: auto;
      translate: 0 -100%;
    }
  }

  .toast {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    max-width: 480px;
    min-height: 52px;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--text);
    box-shadow: var(--shadow-raised);
    color: var(--bg);
    pointer-events: auto;
  }

  /* Uno alla volta: chi arriva e chi va via si danno il cambio nello stesso punto, senza salti. */
  .toast.scoped {
    grid-area: 1 / 1;
    align-self: end;
  }

  .icon {
    flex: none;
    font-size: 22px;
  }

  /* Il messaggio ha i colori invertiti: le icone usano quelli dell'altro tema. */
  .icon.success {
    color: light-dark(#4ade80, #137333);
  }

  .icon.danger {
    color: light-dark(#ff6b5e, #c4161c);
  }

  .message {
    flex: 1;
    font-size: 15px;
    font-weight: 550;
    line-height: 1.35;
  }

  .action {
    flex: none;
    min-height: var(--touch);
    padding: 0 var(--space-2);
    color: inherit;
    font-size: 15px;
    font-weight: 750;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  /*
   * Compatto: una pillola con i colori della pagina, larga quanto il testo. Per le conferme
   * che arrivano a ogni serie: si vede, ma non copre i valori della serie dopo.
   */
  .toast.compact {
    gap: var(--space-2);
    width: auto;
    min-height: var(--touch);
    padding: 0 var(--space-1) 0 var(--space-4);
    border: 1px solid var(--separator);
    border-radius: var(--radius-full);
    background: light-dark(var(--raised), var(--fill));
    color: var(--text);
  }

  .compact:not(:has(.action)) {
    padding-right: var(--space-4);
  }

  .compact .message {
    padding: var(--space-2) 0;
    font-size: 14px;
    font-weight: 600;
  }

  .compact .icon {
    font-size: 18px;
  }

  .compact .icon.success {
    color: var(--success);
  }

  .compact .icon.danger {
    color: var(--danger);
  }

  .compact .action {
    padding: 0 var(--space-3);
    border-radius: var(--radius-full);
    color: var(--accent-text);
    font-size: 14px;
    text-decoration: none;
  }
</style>
