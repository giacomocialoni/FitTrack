<script lang="ts">
  import { databaseName } from "../lib/data/database";
  import { isEmptySummary } from "../lib/data/merge";
  import { plansBySuggestion } from "../lib/domain/plans";
  import { pauseSession, resumeSession, startRest } from "../lib/domain/timers";
  import { app } from "../lib/state/app.svelte";
  import { describeImportSummary } from "../lib/state/messages";
  import { router } from "../lib/state/router.svelte";
  import { workout } from "../lib/state/workout.svelte";
  import { confirm } from "../lib/ui/confirm.svelte";
  import List from "../lib/ui/List.svelte";
  import ListRow from "../lib/ui/ListRow.svelte";
  import { showToast } from "../lib/ui/toast.svelte";
  import { fallbackPlan, loadDemoPayload } from "./demo";

  const session = $derived(app.data.activeSession);
  let loading = $state(false);

  async function loadDemo(): Promise<void> {
    loading = true;
    try {
      const summary = await app.importPayload(await loadDemoPayload());
      if (summary) {
        showToast(
          isEmptySummary(summary)
            ? "Il backup demo era già caricato."
            : `Backup demo caricato: ${describeImportSummary(summary)}.`,
          { tone: "success" },
        );
      }
    } catch (error) {
      showToast(`Backup demo non caricato. ${(error as Error).message}`, { tone: "danger" });
    } finally {
      loading = false;
    }
  }

  async function startTestWorkout(): Promise<void> {
    const plan = plansBySuggestion(app.data.plans, app.data.sessions)[0] ?? fallbackPlan();
    if ((await workout.startFromPlan(plan)) === "started") {
      showToast(`Allenamento di prova avviato: ${plan.name}.`);
    }
  }

  function togglePause(): void {
    if (session) {
      const now = Date.now();
      void app.setActiveSession(session.status === "paused" ? resumeSession(session, now) : pauseSession(session, now));
    }
  }

  function rest(seconds: number): void {
    if (session) {
      void app.setActiveSession(startRest(session, seconds, Date.now()));
    }
  }

  async function discard(): Promise<void> {
    const confirmed = await confirm({
      title: "Scartare l'allenamento in corso?",
      message: "Non verrà salvato nello storico.",
      confirmLabel: "Scarta",
      destructive: true,
    });
    if (confirmed) {
      void app.setActiveSession(null);
    }
  }

  async function wipe(): Promise<void> {
    const confirmed = await confirm({
      title: "Cancellare l'archivio di questa anteprima?",
      message:
        "Schede, storico, peso, creatina e preferenze di questo indirizzo verranno eliminati. Se qui ci sono dati della v1, al riavvio verranno migrati di nuovo.",
      confirmLabel: "Cancella tutto",
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    app.closeDatabase();
    const request = indexedDB.deleteDatabase(databaseName);
    request.onsuccess = () => location.reload();
    request.onerror = () => showToast("Non sono riuscito a cancellare l'archivio.", { tone: "danger" });
    request.onblocked = () => showToast("Chiudi le altre finestre dell'app e riprova.", { tone: "danger" });
  }
</script>

<List title="Sviluppo" footer="Visibile solo nell'anteprima di sviluppo: non esiste nell'app pubblicata.">
  <ListRow
    icon="database"
    iconTone="accent"
    title="Carica il backup demo"
    subtitle="Un anno di schede, allenamenti, pesate e creatina"
    disabled={loading}
    onclick={loadDemo}
  />
  <ListRow
    icon="play"
    iconTone="accent"
    title="Avvia un allenamento di prova"
    subtitle="Con la scheda consigliata"
    disabled={session !== null}
    onclick={startTestWorkout}
  />
  <ListRow
    icon={session?.status === "paused" ? "play" : "pause"}
    title={session?.status === "paused" ? "Riprendi l'allenamento" : "Metti in pausa l'allenamento"}
    disabled={session === null}
    onclick={togglePause}
  />
  <ListRow icon="timer" title="Avvia un recupero di 90 s" disabled={session === null} onclick={() => rest(90)} />
  <ListRow icon="clock" title="Avvia un recupero di 5 s" disabled={session === null} onclick={() => rest(5)} />
  <ListRow
    icon="x-circle"
    iconTone="danger"
    title="Scarta l'allenamento in corso"
    destructive
    disabled={session === null}
    onclick={discard}
  />
  <ListRow
    icon="squares-four"
    title="Catalogo dei componenti"
    href="#/dev/components"
    onclick={(event) => {
      event.preventDefault();
      router.navigate({ name: "components" });
    }}
  />
  <ListRow icon="trash" iconTone="danger" title="Cancella l'archivio" destructive onclick={wipe} />
</List>
