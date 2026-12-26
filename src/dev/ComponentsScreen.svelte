<script lang="ts">
  import { startOfWeek } from "../lib/domain/dates";
  import { workoutsInWeekOf } from "../lib/domain/stats";
  import { type Appearance, planCategories } from "../lib/domain/types";
  import { app } from "../lib/state/app.svelte";
  import { router } from "../lib/state/router.svelte";
  import Alert from "../lib/ui/Alert.svelte";
  import BarChart from "../lib/ui/BarChart.svelte";
  import Button from "../lib/ui/Button.svelte";
  import Card from "../lib/ui/Card.svelte";
  import CategoryIcon from "../lib/ui/CategoryIcon.svelte";
  import type { BarDatum, RankDatum, TimePoint } from "../lib/ui/charts";
  import Chip from "../lib/ui/Chip.svelte";
  import { confirm } from "../lib/ui/confirm.svelte";
  import CountUp from "../lib/ui/CountUp.svelte";
  import EmptyState from "../lib/ui/EmptyState.svelte";
  import { formatClock, formatKg, formatPercent, parseClock } from "../lib/ui/format";
  import IconButton from "../lib/ui/IconButton.svelte";
  import LineChart from "../lib/ui/LineChart.svelte";
  import List from "../lib/ui/List.svelte";
  import ListRow from "../lib/ui/ListRow.svelte";
  import ProgressBar from "../lib/ui/ProgressBar.svelte";
  import RankBars from "../lib/ui/RankBars.svelte";
  import Ring from "../lib/ui/Ring.svelte";
  import ScreenHeader from "../lib/ui/ScreenHeader.svelte";
  import SegmentedControl from "../lib/ui/SegmentedControl.svelte";
  import Sheet from "../lib/ui/Sheet.svelte";
  import Sparks from "../lib/ui/Sparks.svelte";
  import Stepper from "../lib/ui/Stepper.svelte";
  import TextField from "../lib/ui/TextField.svelte";
  import { showToast } from "../lib/ui/toast.svelte";
  import Toggle from "../lib/ui/Toggle.svelte";

  const appearances = [
    { value: "dark", label: "Scuro", icon: "moon" },
    { value: "light", label: "Chiaro", icon: "sun" },
    { value: "system", label: "Auto", icon: "circle-half" },
  ] as const;

  let weight = $state(22.5);
  let reps = $state(10);
  let restSeconds = $state(90);
  let planName = $state("Spinta");
  let note = $state("");
  let period = $state<"week" | "month" | "year">("week");
  let filter = $state("tutte");
  let alertOn = $state(true);
  let screenOn = $state(false);
  let sheetOpen = $state(false);
  let showDismissible = $state(true);
  /** Cambia per rivedere da capo anelli, numeri e scintille. */
  let replay = $state(0);

  // Grafici con i dati veri, se ci sono (per esempio dopo il backup demo).
  const today = new Date();
  const weeks = $derived.by((): BarDatum[] => {
    const real = Array.from({ length: 12 }, (_, index) => {
      const start = startOfWeek(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (11 - index) * 7));
      return {
        key: String(start.getTime()),
        label: `Settimana del ${start.getDate()}/${start.getMonth() + 1}`,
        axisLabel: index % 3 === 2 ? `${start.getDate()}/${start.getMonth() + 1}` : "",
        value: workoutsInWeekOf(app.data.sessions, start),
        highlight: index === 11,
      };
    });
    const sample = [2, 3, 1, 3, 4, 2, 3, 3, 0, 2, 3, 2];
    return real.some((week) => week.value > 0) ? real : real.map((week, index) => ({ ...week, value: sample[index] ?? 0 }));
  });

  const weightPoints = $derived.by((): TimePoint[] => {
    const real = app.data.bodyWeight.slice(-30).map((entry) => ({ t: Date.parse(entry.measuredAt), value: entry.weightKg }));
    if (real.length > 0) {
      return real;
    }
    const start = today.getTime() - 60 * 86_400_000;
    return Array.from({ length: 16 }, (_, index) => ({
      t: start + index * 4 * 86_400_000,
      value: Math.round((79.4 - index * 0.18 + Math.sin(index) * 0.35) * 10) / 10,
    }));
  });

  const muscleSets: RankDatum[] = [
    { key: "petto", label: "Petto", value: 24 },
    { key: "schiena", label: "Schiena", value: 21 },
    { key: "gambe", label: "Gambe", value: 18 },
    { key: "spalle", label: "Spalle", value: 12 },
    { key: "braccia", label: "Braccia", value: 10 },
    { key: "addome", label: "Addome", value: 6 },
  ];

  async function askNormal(): Promise<void> {
    const ok = await confirm({
      title: "Sostituire la scheda?",
      message: "Le modifiche non salvate andranno perse.",
      confirmLabel: "Sostituisci",
    });
    showToast(ok ? "Confermato." : "Annullato.");
  }

  async function askDestructive(): Promise<void> {
    const ok = await confirm({
      title: "Eliminare la scheda «Spinta»?",
      message: "Lo storico degli allenamenti resta intatto.",
      confirmLabel: "Elimina",
      destructive: true,
    });
    if (ok) {
      showToast("Scheda eliminata.", { action: { label: "Annulla", run: () => showToast("Ripristinata.") } });
    }
  }
</script>

<ScreenHeader title="Componenti" eyebrow="Sport scuro" back={{ label: "Indietro", onclick: () => router.back() }} />

<div class="page">
  <Card>
    <SegmentedControl
      label="Aspetto"
      value={app.preferences.appearance}
      options={appearances}
      onchange={(value: Appearance) => app.setAppearance(value)}
    />
  </Card>

  <Card title="Pulsanti">
    <Button size="lg" full icon="play-fill">Inizia allenamento</Button>
    <div class="row">
      <Button variant="secondary">Annulla</Button>
      <Button variant="plain">Modifica</Button>
      <Button variant="danger" icon="trash">Elimina</Button>
    </div>
    <div class="row">
      <Button size="sm" icon="plus">Aggiungi</Button>
      <Button size="sm" variant="secondary" disabled>Disattivato</Button>
    </div>
    <div class="row">
      <IconButton icon="gear-six" label="Impostazioni" />
      <IconButton icon="pencil-simple" label="Modifica" variant="filled" />
      <IconButton icon="check" label="Completa" variant="accent" />
      <IconButton icon="x" label="Chiudi" variant="filled" size="sm" />
    </div>
  </Card>

  <Card title="Stepper">
    <Stepper label="Carico" showLabel bind:value={weight} min={0} max={500} step={1} decimals={2} unit="kg" size="lg" />
    <div class="steppers">
      <Stepper label="Ripetizioni" showLabel bind:value={reps} min={1} max={100} />
      <Stepper
        label="Recupero"
        showLabel
        bind:value={restSeconds}
        min={0}
        max={600}
        step={15}
        format={formatClock}
        parse={parseClock}
      />
      <Stepper label="Carico" layout="stacked" bind:value={weight} min={0} max={500} decimals={2} unit="kg" />
      <Stepper label="Ripetizioni" layout="stacked" bind:value={reps} min={1} max={100} unit="rip" />
    </div>
    <p class="note">Valori: {formatKg(weight)} · {reps} ripetizioni · {formatClock(restSeconds)} di recupero</p>
  </Card>

  <Card title="Campi">
    <TextField label="Nome della scheda" bind:value={planName} maxlength={60} />
    <TextField label="Note" bind:value={note} multiline maxlength={500} placeholder="Come è andata?" />
    <TextField label="Peso" value="abc" error="Scrivi un numero, per esempio 76,4." inputmode="decimal" />
  </Card>

  <Card title="Scelte">
    <SegmentedControl
      label="Periodo"
      bind:value={period}
      options={[
        { value: "week", label: "Settimana" },
        { value: "month", label: "Mese" },
        { value: "year", label: "Anno" },
      ]}
    />
    <div class="chips">
      {#each ["tutte", "petto", "schiena", "gambe", "cardio"] as name (name)}
        <Chip
          label={name.charAt(0).toUpperCase() + name.slice(1)}
          selected={filter === name}
          count={name === "tutte" ? 35 : undefined}
          onclick={() => (filter = name)}
        />
      {/each}
    </div>
    <div class="row">
      <Toggle label="Interruttore singolo" bind:checked={screenOn} />
      <span class="note">Interruttore da solo: {screenOn ? "acceso" : "spento"}</span>
    </div>
  </Card>

  <List title="Elenchi" footer="Righe che portano altrove, azioni, interruttori ed eliminazioni.">
    <ListRow icon="target" iconTone="accent" title="Obiettivo settimanale" value="3 allenamenti" href="#/dev/components" />
    <ListRow title="Push A" subtitle="6 esercizi · circa 55 min" onclick={() => showToast("Riga toccata.")}>
      {#snippet leading()}<CategoryIcon category="chest" size={27} tile />{/snippet}
    </ListRow>
    <ListRow icon="timer" title="Avviso a fine recupero" subtitle="Suono e vibrazione" bind:checked={alertOn} />
    <ListRow icon="info" title="Riga statica" value="Valore" />
    <ListRow icon="trash" iconTone="danger" title="Elimina tutti i dati" destructive onclick={askDestructive} />
  </List>

  <Card title="Fogli e messaggi">
    <Button variant="secondary" full onclick={() => (sheetOpen = true)}>Apri un foglio</Button>
    <div class="two">
      <Button variant="secondary" onclick={askNormal}>Conferma</Button>
      <Button variant="secondary" onclick={askDestructive}>Distruttiva</Button>
    </div>
    <div class="two">
      <Button variant="secondary" onclick={() => showToast("Serie salvata.", { tone: "success" })}>Messaggio</Button>
      <Button
        variant="secondary"
        onclick={() => showToast("Salvataggio non riuscito. Spazio esaurito.", { tone: "danger" })}
      >
        Errore
      </Button>
    </div>
  </Card>

  <section class="stack">
    <h2 class="section-title">Avvisi</h2>
    <Alert tone="info" title="Lo sapevi?">Su iPhone l'app installata e Safari hanno dati separati.</Alert>
    <Alert tone="success">Backup esportato.</Alert>
    <Alert tone="warning" title="Ultimo backup 42 giorni fa">
      Conviene esportarne uno nuovo.
      {#snippet actions()}<Button size="sm">Esporta ora</Button>{/snippet}
    </Alert>
    {#if showDismissible}
      <Alert tone="danger" title="Salvataggio non riuscito" ondismiss={() => (showDismissible = false)}>
        I dati precedenti sono intatti.
      </Alert>
    {/if}
  </section>

  <Card>
    <EmptyState icon="list-checks" title="Ancora nessuna scheda">
      Crea la tua prima scheda o importane una da un file.
      {#snippet actions()}
        <Button size="lg" full icon="plus">Crea una scheda</Button>
        <Button size="lg" full variant="secondary" icon="upload-simple">Importa</Button>
      {/snippet}
    </EmptyState>
  </Card>

  <Card title="Anelli e barre">
    {#key replay}
      <div class="rings">
        <Ring value={2 / 3} label="2 allenamenti su 3" draw>
          <span class="ring-value figure"><CountUp value={2} /><span class="ring-of">/3</span></span>
          <span class="ring-label">allenamenti</span>
        </Ring>
        <Ring value={1} tone="success" size={96} thickness={10} label="Completato al 100%" draw>
          <span class="ring-percent"><CountUp value={100} format={formatPercent} /></span>
          <Sparks radius={48} />
        </Ring>
      </div>
    {/key}
    <Button size="sm" variant="secondary" onclick={() => (replay += 1)}>Rivedi</Button>
    <ProgressBar value={8 / 18} label="Serie completate" valueText="8 su 18" />
    <ProgressBar value={0.35} size="sm" tone="success" label="Avanzamento" />
  </Card>

  <Card title="Allenamenti per settimana">
    <BarChart bars={weeks} label="Allenamenti nelle ultime 12 settimane" target={3} targetLabel="Obiettivo 3" />
  </Card>

  <Card title="Peso corporeo">
    <LineChart
      bands={[{ name: "Peso (kg)", points: weightPoints, formatValue: (value) => formatKg(value), minSpan: 4 }]}
      label="Peso corporeo"
      from={weightPoints[0]?.t}
      to={weightPoints.at(-1)?.t}
    />
  </Card>

  <Card title="Serie per gruppo muscolare">
    <RankBars items={muscleSets} label="Serie completate negli ultimi 7 giorni" />
  </Card>

  <Card title="Icone delle schede">
    <div class="categories">
      {#each planCategories as category (category)}
        <CategoryIcon {category} size={30} tile labelled />
      {/each}
    </div>
  </Card>
</div>

<Sheet bind:open={sheetOpen} title="Nuova scheda" description="Dai un nome alla scheda: potrai cambiarlo in seguito.">
  <TextField label="Nome" bind:value={planName} maxlength={60} />
  {#snippet actions()}
    <Button size="lg" full onclick={() => (sheetOpen = false)}>Crea</Button>
  {/snippet}
</Sheet>

<style>
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  /* Affiancati solo se c'è posto: su iPhone uno sotto l'altro. */
  .steppers {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
    gap: var(--space-4);
  }

  .chips {
    display: flex;
    gap: var(--space-2);
    margin: 0 calc(-1 * var(--space-5));
    padding: 0 var(--space-5);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .note {
    color: var(--text-2);
    font-size: 14px;
  }

  .stack {
    display: grid;
    gap: var(--space-3);
  }

  .section-title {
    padding: 0 var(--space-4);
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }

  .rings {
    display: flex;
    align-items: center;
    justify-content: space-around;
  }

  .ring-value {
    font-size: 40px;
    font-weight: 800;
    line-height: 1;
  }

  .ring-of {
    color: var(--text-2);
    font-size: 22px;
  }

  .ring-label {
    color: var(--text-2);
    font-size: 12px;
    font-weight: 600;
  }

  .ring-percent {
    font-size: 24px;
    font-weight: 800;
  }

  .categories {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
    gap: var(--space-3);
    justify-items: center;
  }
</style>
