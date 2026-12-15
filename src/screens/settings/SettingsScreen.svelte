<script lang="ts">
  import { toDateKey } from "../../lib/domain/dates";
  import { type Appearance, limits } from "../../lib/domain/types";
  import { app, hasData } from "../../lib/state/app.svelte";
  import { dataActions, isBackupDue } from "../../lib/state/data-actions";
  import { devHooks } from "../../lib/state/dev-hooks";
  import { countLabel, describeWeekdays } from "../../lib/state/messages";
  import { router } from "../../lib/state/router.svelte";
  import { tabLabels } from "../../lib/state/routes";
  import { minuteClock } from "../../lib/state/today.svelte";
  import Alert from "../../lib/ui/Alert.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { formatShortDate, formatTime } from "../../lib/ui/format";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SegmentedControl from "../../lib/ui/SegmentedControl.svelte";
  import PlanImport from "../workout/PlanImport.svelte";
  import RestDaysPicker from "./RestDaysPicker.svelte";

  const appearances = [
    { value: "dark", label: "Scuro", icon: "moon" },
    { value: "light", label: "Chiaro", icon: "sun" },
    { value: "system", label: "Automatico", icon: "circle-half" },
  ] as const satisfies readonly { value: Appearance; label: string; icon: string }[];

  const goals = Array.from({ length: limits.weeklyGoal.max - limits.weeklyGoal.min + 1 }, (_, index) => {
    const value = limits.weeklyGoal.min + index;
    return { value, label: String(value) };
  });

  const DevPanel = devHooks.settingsPanel;
  const preferences = $derived(app.preferences);
  const now = $derived(minuteClock.now);
  const backupDue = $derived(isBackupDue(preferences.lastBackupAt, hasData(app.data), now));
  const lastBackup = $derived(preferences.lastBackupAt ? new Date(preferences.lastBackupAt) : null);

  // Si possono sovrascrivere: l'interruttore cambia subito, e torna indietro se il salvataggio non riesce.
  let restAlert = $derived(preferences.restAlert);
  let keepScreenOn = $derived(preferences.keepScreenOn);

  let importer = $state<PlanImport>();
  let importing = $state(false);
  let exporting = $state(false);

  async function exportBackup(): Promise<void> {
    exporting = true;
    try {
      await dataActions.exportBackup();
    } finally {
      exporting = false;
    }
  }
</script>

<ScreenHeader title="Impostazioni" back={{ label: tabLabels[router.tab], onclick: () => router.back() }} />

<div class="page">
  <Card title="Aspetto">
    <SegmentedControl
      label="Aspetto"
      value={preferences.appearance}
      options={appearances}
      onchange={(appearance) => app.setAppearance(appearance)}
    />
    <p class="note">Automatico segue l'impostazione chiaro/scuro del telefono.</p>
  </Card>

  <Card title="Obiettivo settimanale">
    <SegmentedControl
      label="Allenamenti a settimana"
      value={preferences.weeklyGoal}
      options={goals}
      onchange={(weeklyGoal) => app.updatePreferences({ weeklyGoal })}
    />
    <p class="note">
      {countLabel(preferences.weeklyGoal, "allenamento", "allenamenti")} a settimana: in Home vedi a che punto sei e da quante
      settimane di fila lo raggiungi.
    </p>
  </Card>

  <Card title="Giorni di riposo">
    <RestDaysPicker days={preferences.restDays} onchange={(restDays) => app.updatePreferences({ restDays })} />
    <p class="note">
      {preferences.restDays.length > 0
        ? `Riposo: ${describeWeekdays(preferences.restDays)}. Nel calendario hanno la luna.`
        : "Nessuno. Tocca un giorno per segnarlo come riposo: nel calendario avrà la luna."}
    </p>
  </Card>

  <List
    title="Durante l'allenamento"
    footer="L'avviso suona solo con l'app aperta e lo schermo acceso: è un limite delle app web su iPhone. Al ritorno i timer sono comunque esatti."
  >
    <ListRow
      icon="bell-ringing"
      title="Avviso a fine recupero"
      subtitle="Un suono, più la vibrazione dove il telefono la permette"
      bind:checked={restAlert}
      onchange={(value) => void app.updatePreferences({ restAlert: value })}
    />
    <ListRow
      icon="device-mobile"
      title="Schermo sempre acceso"
      subtitle="Mentre l'allenamento è in corso"
      bind:checked={keepScreenOn}
      onchange={(value) => void app.updatePreferences({ keepScreenOn: value })}
    />
  </List>

  <Card title="Dati e backup">
    {#if backupDue}
      <Alert tone="warning" title={lastBackup ? "È ora di un nuovo backup" : "Nessun backup finora"}>
        {lastBackup
          ? `L'ultimo è del ${formatShortDate(lastBackup, now)}. Esportane uno ogni tanto e conservalo fuori dal telefono.`
          : "Esporta un backup ogni tanto e conservalo fuori dal telefono, per esempio su iCloud Drive."}
      </Alert>
    {:else if lastBackup}
      <p class="note">
        Ultimo backup esportato: {toDateKey(lastBackup) === toDateKey(now) ? "oggi" : formatShortDate(lastBackup, now)}, alle
        {formatTime(lastBackup)}.
      </p>
    {/if}
    <div class="buttons">
      <Button icon="export" full disabled={exporting} onclick={exportBackup}>Esporta il backup</Button>
      <Button variant="secondary" icon="tray-arrow-down" full disabled={importing} onclick={() => importer?.pick()}>
        Importa backup o schede
      </Button>
    </div>
    <p class="note">
      Il backup è un file con tutti i tuoi dati. Importarlo unisce i dati a quelli già presenti: non cancella nulla.
    </p>
    <PlanImport bind:this={importer} bind:importing />
  </Card>

  <Card title="Dove sono i tuoi dati">
    <ul class="facts">
      <li>Solo su questo dispositivo: nessun account, nessun server.</li>
      <li>Su iPhone, l'app aggiunta alla schermata Home e Safari hanno dati separati.</li>
      <li>Cancellare i dati del sito o rimuovere l'app li elimina: per questo serve un backup recente.</li>
    </ul>
  </Card>

  <Card title="Crediti">
    <ul class="facts">
      <li>
        Immagini e dati degli esercizi:
        <a href="https://repdb.co" target="_blank" rel="noopener noreferrer">RepDB</a>, secondo la
        <a href="https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md" target="_blank" rel="noopener noreferrer"
          >licenza dei dati</a
        >.
      </li>
      <li>
        Icone: <a href="https://phosphoricons.com" target="_blank" rel="noopener noreferrer">Phosphor Icons</a>, open source con
        licenza MIT.
      </li>
    </ul>
  </Card>

  {#if DevPanel}
    <DevPanel />
  {/if}
</div>

<style>
  .note {
    color: var(--text-2);
    font-size: 14px;
    line-height: 1.45;
  }

  .buttons {
    display: grid;
    gap: var(--space-2);
  }

  .facts {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding-left: var(--space-5);
    font-size: 15px;
    line-height: 1.45;
    list-style: disc;
  }

  .facts li::marker {
    color: var(--text-3);
  }

  .facts a {
    color: var(--accent-text);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
</style>
