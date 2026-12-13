<script lang="ts">
  import type { SessionExercise } from "../../lib/domain/types";
  import type { SetValues } from "../../lib/domain/workout";
  import Button from "../../lib/ui/Button.svelte";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import SetEditor from "./SetEditor.svelte";

  interface Props {
    open: boolean;
    exercise: SessionExercise | null;
    setIndex: number;
    /** Frase in alto, per esempio l'invito ad aggiungere la distanza a fine serie. */
    intro?: string;
    durationLocked?: boolean;
    onchange: (values: SetValues) => void;
    onremove: () => void;
  }

  let { open = $bindable(false), exercise, setIndex, intro, durationLocked = false, onchange, onremove }: Props = $props();

  const timeFormat = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit" });
  const set = $derived(exercise?.sets[setIndex]);
  const completed = $derived(set?.completedAt ? timeFormat.format(new Date(set.completedAt)) : null);
  const removable = $derived(!!exercise && !completed && exercise.sets.length > 1);

  const description = $derived(
    intro ??
      (exercise
        ? `${exercise.exerciseName} · ${completed ? `completata alle ${completed}` : "da fare"}`
        : undefined),
  );
</script>

<Sheet bind:open title="Serie {setIndex + 1}" {description}>
  {#if exercise && set}
    <SetEditor
      {exercise}
      {setIndex}
      showRir
      showDistance={!!completed}
      {durationLocked}
      {onchange}
    />
    {#if !completed}
      <p class="hint">Cambiando ripetizioni, carico o durata, si aggiornano anche le serie successive che avevano lo stesso valore.</p>
    {/if}
  {/if}
  {#snippet actions()}
    <Button size="lg" full onclick={() => (open = false)}>Fatto</Button>
    {#if removable}
      <Button
        variant="plain"
        full
        onclick={() => {
          open = false;
          onremove();
        }}
      >
        Togli questa serie
      </Button>
    {/if}
  {/snippet}
</Sheet>

<style>
  .hint {
    margin-top: var(--space-4);
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.45;
  }
</style>
