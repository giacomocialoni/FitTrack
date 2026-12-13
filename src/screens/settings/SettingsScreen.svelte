<script lang="ts">
  import type { Appearance } from "../../lib/domain/types";
  import { app } from "../../lib/state/app.svelte";
  import { devHooks } from "../../lib/state/dev-hooks";
  import { countLabel, describeWeekdays } from "../../lib/state/messages";
  import { router } from "../../lib/state/router.svelte";
  import { tabLabels } from "../../lib/state/routes";
  import Card from "../../lib/ui/Card.svelte";
  import List from "../../lib/ui/List.svelte";
  import ListRow from "../../lib/ui/ListRow.svelte";
  import ScreenHeader from "../../lib/ui/ScreenHeader.svelte";
  import SegmentedControl from "../../lib/ui/SegmentedControl.svelte";

  const appearances = [
    { value: "dark", label: "Scuro", icon: "moon" },
    { value: "light", label: "Chiaro", icon: "sun" },
    { value: "system", label: "Automatico", icon: "circle-half" },
  ] as const satisfies readonly { value: Appearance; label: string; icon: string }[];

  const DevPanel = devHooks.settingsPanel;
  const preferences = $derived(app.preferences);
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

  <List title="Allenamento" footer="Si potranno modificare nella fase 6.">
    <ListRow
      icon="target"
      title="Obiettivo settimanale"
      value={countLabel(preferences.weeklyGoal, "allenamento", "allenamenti")}
    />
    <ListRow icon="calendar-blank" title="Giorni di riposo" value={describeWeekdays(preferences.restDays)} />
    <ListRow icon="timer" title="Avviso a fine recupero" value={preferences.restAlert ? "Sì" : "No"} />
    <ListRow icon="sun" title="Schermo acceso" value={preferences.keepScreenOn ? "Sì" : "No"} />
  </List>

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
</style>
