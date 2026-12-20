/**
 * Percorsi dell'app (piano di lavoro §2). Si usa l'indirizzo dopo il "#":
 * funziona offline e nella sottocartella di GitHub Pages senza configurazioni.
 */

export const tabs = ["home", "workout", "stats"] as const;
export type TabName = (typeof tabs)[number];

export const tabLabels: Record<TabName, string> = { home: "Home", workout: "Workout", stats: "Stats" };

export type Route =
  | { name: TabName }
  | { name: "settings" }
  | { name: "session" }
  /** Catalogo degli esercizi. */
  | { name: "exercises" }
  /** Editor di una scheda; planId null per una scheda nuova. */
  | { name: "plan-editor"; planId: string | null }
  /** Dettaglio di una sessione dello storico. */
  | { name: "session-detail"; sessionId: string }
  /** Andamento e record di un esercizio. */
  | { name: "exercise-progress"; exerciseId: string }
  /** Solo durante lo sviluppo: il catalogo dei componenti dello stile. */
  | { name: "components" };

type FixedRoute = Exclude<Route, { name: "plan-editor" | "session-detail" | "exercise-progress" }>;

const paths: Record<FixedRoute["name"], string> = {
  home: "/home",
  workout: "/workout",
  stats: "/stats",
  settings: "/settings",
  session: "/session",
  exercises: "/exercises",
  components: "/dev/components",
};

const newPlanPath = "/plans/new";
const planPathPattern = /^\/plans\/([^/]+)$/;
const sessionPathPattern = /^\/history\/([^/]+)$/;
const exercisePathPattern = /^\/progress\/([^/]+)$/;

export function isTab(name: string): name is TabName {
  return (tabs as readonly string[]).includes(name);
}

/**
 * Direzione di un passaggio tra due sezioni, nell'ordine della barra (Home, Workout, Stats):
 * 1 verso destra, -1 verso sinistra, 0 per tutti gli altri cambi di schermata.
 */
export function tabStep(from: Route, to: Route): -1 | 0 | 1 {
  if (!isTab(from.name) || !isTab(to.name) || from.name === to.name) {
    return 0;
  }
  return tabs.indexOf(to.name) > tabs.indexOf(from.name) ? 1 : -1;
}

export function routePath(route: Route): string {
  switch (route.name) {
    case "plan-editor":
      return route.planId === null ? newPlanPath : `/plans/${encodeURIComponent(route.planId)}`;
    case "session-detail":
      return `/history/${encodeURIComponent(route.sessionId)}`;
    case "exercise-progress":
      return `/progress/${encodeURIComponent(route.exerciseId)}`;
    default:
      return paths[route.name];
  }
}

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** "#/workout" → la sezione Workout. Indirizzo vuoto → Home; sconosciuto → null. */
export function parseRoute(hash: string, options: { dev: boolean }): Route | null {
  const path = hash.replace(/^#/, "").replace(/\/+$/, "") || "/home";
  if (path === newPlanPath) {
    return { name: "plan-editor", planId: null };
  }
  const planMatch = planPathPattern.exec(path);
  if (planMatch) {
    const planId = decodeSegment(planMatch[1] ?? "");
    return planId ? { name: "plan-editor", planId } : null;
  }
  const sessionMatch = sessionPathPattern.exec(path);
  if (sessionMatch) {
    const sessionId = decodeSegment(sessionMatch[1] ?? "");
    return sessionId ? { name: "session-detail", sessionId } : null;
  }
  const exerciseMatch = exercisePathPattern.exec(path);
  if (exerciseMatch) {
    const exerciseId = decodeSegment(exerciseMatch[1] ?? "");
    return exerciseId ? { name: "exercise-progress", exerciseId } : null;
  }
  for (const [name, routePathValue] of Object.entries(paths) as [FixedRoute["name"], string][]) {
    if (routePathValue === path) {
      if (name === "components" && !options.dev) {
        return null;
      }
      return { name } as Route;
    }
  }
  return null;
}
