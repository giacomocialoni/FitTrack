<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import TextField from "../../lib/ui/TextField.svelte";

  interface Props {
    open: boolean;
    title: string;
    description?: string;
    value: string;
    maxlength: number;
    onsave: (note: string) => void;
  }

  let { open = $bindable(false), title, description, value, maxlength, onsave }: Props = $props();

  let draft = $state("");

  // A ogni apertura si riparte dalla nota salvata.
  $effect(() => {
    if (open) {
      draft = untrack(() => value);
    }
  });

  function save(): void {
    open = false;
    onsave(draft);
  }
</script>

<Sheet bind:open {title} {description}>
  <TextField bind:value={draft} label="Nota" multiline rows={5} {maxlength} placeholder="Come è andata, cosa cambiare la prossima volta…" />
  {#snippet actions()}
    <Button size="lg" full disabled={draft === value} onclick={save}>Salva la nota</Button>
  {/snippet}
</Sheet>
