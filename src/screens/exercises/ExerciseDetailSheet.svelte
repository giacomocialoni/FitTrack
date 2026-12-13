<script lang="ts">
  import { getExercise } from "../../lib/domain/catalog";
  import Alert from "../../lib/ui/Alert.svelte";
  import { measureLabels } from "../../lib/ui/describe";
  import Sheet from "../../lib/ui/Sheet.svelte";
  import ExerciseImages from "./ExerciseImages.svelte";

  interface Props {
    open: boolean;
    exerciseId: string | null;
    /** Nome da mostrare se l'esercizio non è più nel catalogo (per esempio da una sessione vecchia). */
    fallbackName?: string;
  }

  let { open = $bindable(false), exerciseId, fallbackName = "Esercizio" }: Props = $props();

  const exercise = $derived(exerciseId ? getExercise(exerciseId) : undefined);
</script>

<Sheet
  bind:open
  title={exercise?.name ?? fallbackName}
  description={exercise ? `${exercise.group} · ${measureLabels[exercise.measure]}` : undefined}
>
  {#if exercise}
    <div class="detail">
      <ExerciseImages {exercise} variant="full" />

      <dl class="facts">
        <div>
          <dt>Muscolo principale</dt>
          <dd>{exercise.primaryMuscle}</dd>
        </div>
        {#if exercise.secondaryMuscles.length > 0}
          <div>
            <dt>Muscoli secondari</dt>
            <dd>{exercise.secondaryMuscles.join(", ")}</dd>
          </div>
        {/if}
        <div>
          <dt>Attrezzatura</dt>
          <dd>{exercise.equipment.join(", ")}</dd>
        </div>
      </dl>

      <p>{exercise.description}</p>

      {#if exercise.note}
        <Alert tone="warning" title="Attenzione">{exercise.note}</Alert>
      {/if}

      <section aria-labelledby="technique-title">
        <h3 id="technique-title">Tecnica</h3>
        <ol>
          {#each exercise.technique as step (step)}<li>{step}</li>{/each}
        </ol>
      </section>

      <section aria-labelledby="mistakes-title">
        <h3 id="mistakes-title">Errori comuni</h3>
        <ul>
          {#each exercise.commonMistakes as mistake (mistake)}<li>{mistake}</li>{/each}
        </ul>
      </section>
    </div>
  {:else}
    <p class="missing">Questo esercizio non è più nel catalogo: resta il nome salvato nell'allenamento.</p>
  {/if}
</Sheet>

<style>
  .detail {
    display: grid;
    gap: var(--space-5);
    padding-bottom: var(--space-2);
    font-size: 16px;
    line-height: 1.5;
  }

  .facts {
    display: grid;
    gap: var(--space-3);
  }

  dt {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  dd {
    font-weight: 550;
  }

  section {
    display: grid;
    gap: var(--space-2);
  }

  h3 {
    font-size: 17px;
    font-weight: 700;
  }

  ol,
  ul {
    display: grid;
    gap: var(--space-2);
    padding-left: 1.25em;
  }

  ol {
    list-style: decimal;
  }

  ul {
    list-style: disc;
  }

  li::marker {
    color: var(--text-2);
  }

  .missing {
    color: var(--text-2);
  }
</style>
