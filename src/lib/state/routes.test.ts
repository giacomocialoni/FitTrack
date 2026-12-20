import { describe, expect, it } from "vitest";
import { isTab, parseRoute, routePath, tabStep } from "./routes";

describe("percorsi", () => {
  it("riconosce le tre sezioni, le impostazioni e l'allenamento", () => {
    expect(parseRoute("#/home", { dev: false })).toEqual({ name: "home" });
    expect(parseRoute("#/workout", { dev: false })).toEqual({ name: "workout" });
    expect(parseRoute("#/stats/", { dev: false })).toEqual({ name: "stats" });
    expect(parseRoute("#/settings", { dev: false })).toEqual({ name: "settings" });
    expect(parseRoute("#/session", { dev: false })).toEqual({ name: "session" });
  });

  it("senza indirizzo apre Home; un indirizzo sconosciuto non porta da nessuna parte", () => {
    expect(parseRoute("", { dev: false })).toEqual({ name: "home" });
    expect(parseRoute("#/", { dev: false })).toEqual({ name: "home" });
    expect(parseRoute("#/boh", { dev: false })).toBeNull();
  });

  it("il catalogo dei componenti esiste solo durante lo sviluppo", () => {
    expect(parseRoute("#/dev/components", { dev: true })).toEqual({ name: "components" });
    expect(parseRoute("#/dev/components", { dev: false })).toBeNull();
  });

  it("apre il catalogo degli esercizi e l'editor di una scheda, nuova o esistente", () => {
    expect(parseRoute("#/exercises", { dev: false })).toEqual({ name: "exercises" });
    expect(parseRoute("#/plans/new", { dev: false })).toEqual({ name: "plan-editor", planId: null });
    expect(parseRoute("#/plans/abc-123/", { dev: false })).toEqual({ name: "plan-editor", planId: "abc-123" });
    expect(parseRoute("#/plans/a%20b", { dev: false })).toEqual({ name: "plan-editor", planId: "a b" });
    expect(parseRoute("#/plans/%E0%A4", { dev: false })).toBeNull();
    expect(parseRoute("#/plans", { dev: false })).toBeNull();
    expect(parseRoute("#/plans/a/b", { dev: false })).toBeNull();
    expect(routePath({ name: "plan-editor", planId: null })).toBe("/plans/new");
    expect(routePath({ name: "plan-editor", planId: "a b" })).toBe("/plans/a%20b");
    expect(routePath({ name: "exercises" })).toBe("/exercises");
  });

  it("apre il dettaglio di una sessione e l'andamento di un esercizio", () => {
    expect(parseRoute("#/history/abc-1", { dev: false })).toEqual({ name: "session-detail", sessionId: "abc-1" });
    expect(parseRoute("#/progress/plank/", { dev: false })).toEqual({ name: "exercise-progress", exerciseId: "plank" });
    expect(parseRoute("#/history", { dev: false })).toBeNull();
    expect(parseRoute("#/progress/a/b", { dev: false })).toBeNull();
    expect(routePath({ name: "session-detail", sessionId: "a b" })).toBe("/history/a%20b");
    expect(routePath({ name: "exercise-progress", exerciseId: "plank" })).toBe("/progress/plank");
  });

  it("ricostruisce l'indirizzo e distingue le sezioni", () => {
    expect(routePath({ name: "stats" })).toBe("/stats");
    expect(isTab("workout")).toBe(true);
    expect(isTab("settings")).toBe(false);
  });

  it("dà la direzione del passaggio tra due sezioni, nell'ordine della barra", () => {
    expect(tabStep({ name: "home" }, { name: "workout" })).toBe(1);
    expect(tabStep({ name: "home" }, { name: "stats" })).toBe(1);
    expect(tabStep({ name: "stats" }, { name: "workout" })).toBe(-1);
    expect(tabStep({ name: "workout" }, { name: "workout" })).toBe(0);
    expect(tabStep({ name: "settings" }, { name: "workout" })).toBe(0);
    expect(tabStep({ name: "home" }, { name: "session" })).toBe(0);
  });
});
