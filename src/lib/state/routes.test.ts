import { describe, expect, it } from "vitest";
import { isTab, parseRoute, routePath } from "./routes";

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

  it("ricostruisce l'indirizzo e distingue le sezioni", () => {
    expect(routePath({ name: "stats" })).toBe("/stats");
    expect(isTab("workout")).toBe(true);
    expect(isTab("settings")).toBe(false);
  });
});
