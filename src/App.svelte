<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { fade, fly } from "svelte/transition";
  import { overview } from "./lib/domain/overview";
  import SessionDock from "./lib/layout/SessionDock.svelte";
  import TabBar from "./lib/layout/TabBar.svelte";
  import { prepareSound } from "./lib/state/alerts";
  import { app } from "./lib/state/app.svelte";
  import { clock } from "./lib/state/clock.svelte";
  import { devHooks } from "./lib/state/dev-hooks";
  import { homeView } from "./lib/state/home-view.svelte";
  import { router } from "./lib/state/router.svelte";
  import { routePath } from "./lib/state/routes";
  import { tabBar } from "./lib/state/tabbar.svelte";
  import { applyTheme, resolveTheme, storeAppearanceHint } from "./lib/state/theme";
  import { keepScreenAwake } from "./lib/state/wake-lock";
  import { workout } from "./lib/state/workout.svelte";
  import ConfirmHost from "./lib/ui/ConfirmHost.svelte";
  import { motion } from "./lib/ui/motion.svelte";
  import ToastHost from "./lib/ui/ToastHost.svelte";
  import ExercisesScreen from "./screens/exercises/ExercisesScreen.svelte";
  import HomeScreen from "./screens/home/HomeScreen.svelte";
  import SessionScreen from "./screens/session/SessionScreen.svelte";
  import SettingsScreen from "./screens/settings/SettingsScreen.svelte";
  import ExerciseProgressScreen from "./screens/stats/ExerciseProgressScreen.svelte";
  import SessionDetailScreen from "./screens/stats/SessionDetailScreen.svelte";
  import StatsScreen from "./screens/stats/StatsScreen.svelte";
  import LoadingScreen from "./screens/system/LoadingScreen.svelte";
  import UnavailableScreen from "./screens/system/UnavailableScreen.svelte";
  import UnreadableScreen from "./screens/system/UnreadableScreen.svelte";
  import PlanEditorScreen from "./screens/workout/PlanEditorScreen.svelte";
  import WorkoutScreen from "./screens/workout/WorkoutScreen.svelte";

  const prefersLight = new MediaQuery("(prefers-color-scheme: light)", false);
  const ComponentsScreen = devHooks.componentsScreen;

  onMount(() => {
    const stopRouter = router.start();
    void app.start();
    return stopRouter;
  });

  // Tema: segue la preferenza salvata (e il sistema, in automatico). Finché i dati non
  // sono pronti resta quello scelto da index.html prima del primo disegno.
  $effect(() => {
    if (app.status.kind !== "ready") {
      return;
    }
    const { appearance } = app.preferences;
    applyTheme(resolveTheme(appearance, prefersLight.current));
    storeAppearanceHint(appearance);
  });

  // Le settimane di fila all'avvio: la fiamma della Home si accende se da qui in poi aumentano, anche
  // quando iOS ha ricaricato l'app a metà allenamento e la Home non si è ancora vista.
  $effect(() => {
    if (app.status.kind === "ready") {
      untrack(() => homeView.noteStreak(overview(app.data.sessions, app.preferences.weeklyGoal, new Date()).streak));
    }
  });

  // Allenamento attivo: avvisi a fine recupero e fine serie, schermo acceso, audio pronto.
  const hasSession = $derived(app.data.activeSession !== null);
  const keepAwake = $derived(app.data.activeSession?.status === "running" && app.preferences.keepScreenOn);

  $effect(() => {
    if (hasSession) {
      workout.watch(clock.now);
    }
  });

  $effect(() => {
    if (keepAwake) {
      return keepScreenAwake();
    }
  });

  // Su iPhone l'audio parte solo dopo un tocco: dopo una ricarica basta toccare un punto qualsiasi.
  $effect(() => {
    if (!hasSession) {
      return;
    }
    window.addEventListener("pointerup", prepareSound, { passive: true });
    window.addEventListener("keydown", prepareSound);
    return () => {
      window.removeEventListener("pointerup", prepareSound);
      window.removeEventListener("keydown", prepareSound);
    };
  });

  const route = $derived(router.route);
  // A tutto schermo, senza barra delle sezioni: allenamento, editor delle schede, catalogo dei componenti.
  const fullScreen = $derived(route.name === "session" || route.name === "plan-editor" || route.name === "components");
  const session = $derived(app.data.activeSession);
  const showDock = $derived(!fullScreen && session !== null);

  // Spazio occupato in basso da barra delle sezioni e richiamo dell'allenamento, sempre con la
  // barra intera perché il contenuto non salti quando si rimpicciolisce; durante l'allenamento,
  // dal pannello delle azioni (che ne scrive l'altezza in --session-panel).
  const chromeBottom = $derived(
    fullScreen
      ? "var(--session-panel, env(safe-area-inset-bottom))"
      : showDock
        ? "calc(var(--tabbar-gap) + var(--tabbar-height) + var(--dock-height) + 2 * var(--space-2))"
        : "calc(var(--tabbar-gap) + var(--tabbar-height) + var(--space-2))",
  );

  // Tra due sezioni la schermata entra dal lato di quella toccata; negli altri casi, dissolvenza.
  function enter(node: Element) {
    const step = router.step;
    return step === 0
      ? fade(node, { duration: motion(140) })
      : fly(node, { x: step * 24, opacity: 0, duration: motion(240) });
  }
</script>

<div class="app" style:--chrome-bottom={chromeBottom}>
  {#if app.status.kind === "loading"}
    <LoadingScreen />
  {:else if app.status.kind === "unreadable"}
    <UnreadableScreen error={app.status.error} />
  {:else if app.status.kind === "unavailable"}
    <UnavailableScreen error={app.status.error} />
  {:else}
    <div class="screen">
      {#key routePath(route)}
        <div in:enter>
          {#if route.name === "home"}
            <HomeScreen />
          {:else if route.name === "workout"}
            <WorkoutScreen />
          {:else if route.name === "stats"}
            <StatsScreen />
          {:else if route.name === "settings"}
            <SettingsScreen />
          {:else if route.name === "session"}
            <SessionScreen />
          {:else if route.name === "exercises"}
            <ExercisesScreen />
          {:else if route.name === "plan-editor"}
            <PlanEditorScreen planId={route.planId} />
          {:else if route.name === "session-detail"}
            <SessionDetailScreen sessionId={route.sessionId} />
          {:else if route.name === "exercise-progress"}
            <ExerciseProgressScreen exerciseId={route.exerciseId} />
          {:else if route.name === "components" && ComponentsScreen}
            <ComponentsScreen />
          {/if}
        </div>
      {/key}
    </div>
    {#if !fullScreen}
      {#if session}
        <div class="dock-slot" class:compact={tabBar.compact}><SessionDock {session} /></div>
      {/if}
      <TabBar {session} />
    {/if}
  {/if}
  <ToastHost />
  <ConfirmHost />
</div>

<style>
  .screen {
    padding-bottom: var(--chrome-bottom);
    /* Mentre una schermata entra di lato non compare lo scorrimento orizzontale. */
    overflow-x: clip;
  }

  .dock-slot {
    position: fixed;
    right: var(--space-4);
    bottom: calc(var(--tabbar-gap) + var(--tabbar-height) + var(--space-2));
    left: var(--space-4);
    z-index: 41;
    transition: transform var(--duration-spring) var(--ease-spring);
  }

  /* Segue la barra delle sezioni quando si rimpicciolisce. */
  .dock-slot.compact {
    transform: translateY(calc(var(--tabbar-height) - var(--tabbar-compact-height)));
  }

  /* Ancorato all'altezza intera dello schermo: vedi TabBar.svelte. */
  @media (display-mode: standalone) {
    .dock-slot {
      top: calc(100lvh - var(--tabbar-gap) - var(--tabbar-height) - var(--space-2));
      bottom: auto;
      translate: 0 -100%;
    }
  }
</style>
