/** Icone delle schede: ogni categoria ha i due simboli usati da CategoryIcon.svelte. */
import { describe, expect, it } from "vitest";
import sprite from "../../../public/icons/workout-icons.svg?raw";
import { planCategories } from "../domain/types";

describe("icone delle schede", () => {
  it.each(planCategories)("%s ha il simbolo normale e quello semplificato", (category) => {
    expect(sprite).toContain(`<symbol id="icon-${category}" viewBox="0 0 24 24">`);
    expect(sprite).toContain(`<symbol id="icon-${category}-small" viewBox="0 0 24 24">`);
  });

  it("segue i colori del tema e non usa riferimenti che Safari non risolve in un file esterno", () => {
    const drawings = sprite.replace(/<!--[\s\S]*?-->/g, "");
    expect(drawings).not.toMatch(/url\(#/);
    expect(drawings).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
    const symbols = drawings.match(/<symbol /g) ?? [];
    expect(drawings.match(/fill="currentColor"/g)).toHaveLength(symbols.length);
  });
});
