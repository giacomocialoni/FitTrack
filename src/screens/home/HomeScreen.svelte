<script lang="ts">
  import { greetingFor } from "../../lib/domain/greeting";
  import { app } from "../../lib/state/app.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import { formatLongDate } from "../../lib/ui/format";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SettingsButton from "../SettingsButton.svelte";
  import MigrationNotice from "./MigrationNotice.svelte";

  const today = new Date();
</script>

<ScreenHeader title={greetingFor(today.getHours())} eyebrow={formatLongDate(today)}>
  {#snippet actions()}<SettingsButton />{/snippet}
</ScreenHeader>

<div class="page">
  {#if app.migrationNotice}
    <MigrationNotice notice={app.migrationNotice} ondismiss={() => app.dismissMigrationNotice()} />
  {/if}

  <Card>
    <EmptyState icon="calendar-blank" title="La panoramica di oggi">
      Obiettivo della settimana, prossimo allenamento, calendario, creatina e peso arrivano nella fase 5.
    </EmptyState>
  </Card>

  <List title="Sul dispositivo" footer="I dati restano solo su questo dispositivo.">
    <ListRow icon="list-checks" title="Schede" value={String(app.data.plans.length)} />
    <ListRow icon="barbell" title="Allenamenti nello storico" value={String(app.data.sessions.length)} />
    <ListRow icon="scales" title="Pesate" value={String(app.data.bodyWeight.length)} />
    <ListRow icon="pill" title="Giorni di creatina" value={String(app.data.creatine.length)} />
  </List>
</div>
