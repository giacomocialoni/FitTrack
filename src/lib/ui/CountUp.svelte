<script lang="ts">
  import { untrack } from "svelte";
  import { cubicOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { roundTo } from "../domain/sessions";
  import { drawMs, motion, whenSeen } from "./motion.svelte";

  interface Props {
    value: number;
    /** Come si scrive il numero, per esempio formatKg. */
    format?: (value: number) => string;
    /** Da dove parte. Se è il valore stesso, il numero si muove solo quando cambia. */
    from?: number;
  }

  let { value, format = String, from = 0 }: Props = $props();

  const tween = new Tween(
    untrack(() => from),
    { easing: cubicOut },
  );
  let seen = $state(false);

  $effect(() => {
    if (seen) {
      void tween.set(value, { duration: motion(drawMs) });
    }
  });

  // Mentre si muove il numero resta tondo, con un decimale se il valore ne ha.
  const passing = $derived(roundTo(tween.current, Number.isInteger(value) ? 0 : 1));
</script>

<!-- Finché si muove VoiceOver legge già il valore finale; all'arrivo resta un testo normale. -->
<span {@attach whenSeen(() => (seen = true))}
  >{#if tween.current === value}{format(value)}{:else}<span aria-hidden="true">{format(passing)}</span><span
      class="visually-hidden">{format(value)}</span
    >{/if}</span
>
