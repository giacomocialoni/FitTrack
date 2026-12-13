<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import Icon from "./Icon.svelte";
  import { motion } from "./motion.svelte";
  import { toaster } from "./toast.svelte";
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each toaster.items as toast (toast.id)}
    <div class="toast" in:fly={{ y: 24, duration: motion(220) }} out:fade={{ duration: motion(160) }}>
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
    bottom: calc(var(--chrome-bottom, env(safe-area-inset-bottom)) + var(--space-3));
    left: 0;
    z-index: 60;
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-4);
    pointer-events: none;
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
</style>
