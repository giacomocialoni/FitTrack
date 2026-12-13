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
  /** Solo durante lo sviluppo: il catalogo dei componenti dello stile. */
  | { name: "components" };

const paths: Record<Route["name"], string> = {
  home: "/home",
  workout: "/workout",
  stats: "/stats",
  settings: "/settings",
  session: "/session",
  components: "/dev/components",
};

export function isTab(name: string): name is TabName {
  return (tabs as readonly string[]).includes(name);
}

export function routePath(route: Route): string {
  return paths[route.name];
}

/** "#/workout" → la sezione Workout. Indirizzo vuoto → Home; sconosciuto → null. */
export function parseRoute(hash: string, options: { dev: boolean }): Route | null {
  const path = hash.replace(/^#/, "").replace(/\/+$/, "") || "/home";
  for (const [name, routePathValue] of Object.entries(paths) as [Route["name"], string][]) {
    if (routePathValue === path) {
      if (name === "components" && !options.dev) {
        return null;
      }
      return { name } as Route;
    }
  }
  return null;
}
