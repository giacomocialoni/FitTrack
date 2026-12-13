<script lang="ts">
  import { router } from "../lib/state/router.svelte";
  import IconButton from "../lib/ui/IconButton.svelte";
</script>

<IconButton icon="gear-six" label="Impostazioni" onclick={() => router.navigate({ name: "settings" })} />
