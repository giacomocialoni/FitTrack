<script lang="ts">
  import Button from "./Button.svelte";
  import { confirmQueue, type PendingConfirm } from "./confirm.svelte";
  import Sheet from "./Sheet.svelte";

  let open = $state(false);
  // Resta visibile durante l'animazione di chiusura, anche dopo la risposta.
  let shown = $state.raw<PendingConfirm | null>(null);
  let answered = false;

  $effect(() => {
    const pending = confirmQueue.current;
    if (pending && pending !== shown) {
      shown = pending;
      answered = false;
      open = true;
    }
  });

  function answer(confirmed: boolean): void {
    if (!shown || answered) {
      return;
    }
    answered = true;
    shown.resolve(confirmed);
    if (confirmQueue.current === shown) {
      confirmQueue.current = null;
    }
    open = false;
  }
</script>

<Sheet
  bind:open
  title={shown?.title ?? ""}
  description={shown?.message}
  closeButton={false}
  onclose={() => answer(false)}
>
  {#snippet actions()}
    <Button
      variant={shown?.destructive ? "danger" : "primary"}
      size="lg"
      full
      onclick={() => answer(true)}
    >
      {shown?.confirmLabel}
    </Button>
    <Button variant="secondary" size="lg" full data-autofocus onclick={() => answer(false)}>
      {shown?.cancelLabel ?? "Annulla"}
    </Button>
  {/snippet}
</Sheet>
