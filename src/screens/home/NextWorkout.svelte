<script lang="ts">
  import { countPlanSets, estimatePlanMinutes, lastSessionTimeByPlan, plansBySuggestion } from "../../lib/domain/plans";
  import { app } from "../../lib/state/app.svelte";
  import { countLabel } from "../../lib/state/messages";
  import { router } from "../../lib/state/router.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import CategoryIcon from "../../lib/ui/CategoryIcon.svelte";
  import { formatShortDate, joinParts } from "../../lib/ui/format";
  import Icon from "../../lib/ui/Icon.svelte";
  import PlanImport from "../workout/PlanImport.svelte";
  import { startFreeWorkout, startPlanWorkout } from "../workout/start";
  import ActiveWorkout from "./ActiveWorkout.svelte";
  import PlanChooserSheet from "./PlanChooserSheet.svelte";

  const titleId = $props.id();
  const active = $derived(app.data.activeSession);
  const plans = $derived(app.data.plans);
  const suggested = $derived(plansBySuggestion(plans, app.data.sessions)[0] ?? null);
  const lastTime = $derived(suggested ? lastSessionTimeByPlan(app.data.sessions).get(suggested.id) : undefined);
  let chooserOpen = $state(false);
  let starting = $state(false);
  let importer = $state<PlanImport>();
  let importing = $state(false);

  async function start(): Promise<void> {
    if (suggested) {
      starting = true;
      await startPlanWorkout(suggested);
      starting = false;
    }
  }
</script>

{#if active}
  <ActiveWorkout session={active} />
{:else if suggested}
  <section class="next" aria-labelledby={titleId}>
    <h2 id={titleId} class="overline">Prossimo allenamento</h2>
    <div class="plan">
      <CategoryIcon category={suggested.category} size={36} tile />
      <div class="plan-text">
        <p class="name">{suggested.name}</p>
        <p class="meta">
          {joinParts([
            countLabel(suggested.exercises.length, "esercizio", "esercizi"),
            `${countPlanSets(suggested)} serie`,
            `circa ${estimatePlanMinutes(suggested)} min`,
          ])}
        </p>
        <p class="meta">
          {lastTime === undefined ? "Mai fatta finora" : `Ultima volta ${formatShortDate(new Date(lastTime))}`}
        </p>
      </div>
    </div>
    <Button size="lg" full icon="play-fill" disabled={starting} onclick={start}>Inizia</Button>
    <ul class="more">
      <li>
        <button type="button" onclick={() => (chooserOpen = true)}>
          <Icon name="swap" size={20} />Scegli un'altra scheda<Icon name="caret-right" size={16} />
        </button>
      </li>
      <li>
        <button type="button" onclick={() => void startFreeWorkout()}>
          <Icon name="barbell" size={20} />Allenamento libero<Icon name="caret-right" size={16} />
        </button>
      </li>
    </ul>
  </section>
{:else}
  <section class="next" aria-labelledby={titleId}>
    <h2 id={titleId} class="overline">Prossimo allenamento</h2>
    <div class="empty">
      <p class="name">{plans.length === 0 ? "Ancora nessuna scheda" : "Nessuna scheda con esercizi"}</p>
      <p class="meta">
        {plans.length === 0
          ? "Crea la tua prima scheda o importala da un file. Oppure allenati a ruota libera, scegliendo gli esercizi mentre ti alleni."
          : "Aggiungi esercizi a una scheda per avviarla da qui. Oppure allenati a ruota libera."}
      </p>
    </div>
    {#if plans.length === 0}
      <Button size="lg" full icon="plus" onclick={() => router.navigate({ name: "plan-editor", planId: null })}>
        Crea una scheda
      </Button>
    {:else}
      <Button size="lg" full icon="list-checks" onclick={() => router.navigate({ name: "workout" })}>
        Vai alle schede
      </Button>
    {/if}
    <ul class="more">
      {#if plans.length === 0}
        <li>
          <button type="button" disabled={importing} onclick={() => importer?.pick()}>
            <Icon name="tray-arrow-down" size={20} />{importing ? "Importazione in corso…" : "Importa schede da un file"}
            <Icon name="caret-right" size={16} />
          </button>
        </li>
      {/if}
      <li>
        <button type="button" onclick={() => void startFreeWorkout()}>
          <Icon name="barbell" size={20} />Allenamento libero<Icon name="caret-right" size={16} />
        </button>
      </li>
    </ul>
  </section>
  <PlanImport bind:this={importer} bind:importing />
{/if}

<PlanChooserSheet bind:open={chooserOpen} />

<style>
  .next {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5);
    border-radius: var(--radius-lg);
    background: var(--card);
  }

  .overline {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .plan {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  .plan-text,
  .empty {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .name {
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.01em;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .meta {
    color: var(--text-2);
    font-size: 15px;
  }

  .empty .meta {
    margin-top: var(--space-1);
  }

  /* Alternative all'avvio: righe di testo, più leggere del pulsante principale. */
  .more {
    margin: calc(-1 * var(--space-2)) 0 calc(-1 * var(--space-3));
  }

  .more li + li {
    border-top: 1px solid var(--separator);
  }

  .more button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--touch);
    padding: var(--space-2) 0;
    color: var(--accent-text);
    font-size: 17px;
    font-weight: 600;
    text-align: left;
  }

  .more button:disabled {
    opacity: 0.5;
  }

  .more button :global(.icon:last-child) {
    margin-left: auto;
    color: var(--text-3);
  }
</style>
