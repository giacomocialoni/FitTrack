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
  /** Solo durante lo sviluppo: il catalogo dei componenti dello stile. */
  | { name: "components" };

type FixedRoute = Exclude<Route, { name: "plan-editor" }>;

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

export function isTab(name: string): name is TabName {
  return (tabs as readonly string[]).includes(name);
}

export function routePath(route: Route): string {
  if (route.name === "plan-editor") {
    return route.planId === null ? newPlanPath : `/plans/${encodeURIComponent(route.planId)}`;
  }
  return paths[route.name];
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
