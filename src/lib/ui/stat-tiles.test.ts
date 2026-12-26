import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import { formatKg } from "./format";
import StatTiles from "./StatTiles.svelte";

/** Il testo che legge VoiceOver: tutto tranne ciò che è nascosto alle tecnologie assistive. */
const spoken = (html: string) =>
  html
    .replace(/<span aria-hidden="true">[^<]*<\/span>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const tiles = (list: { label: string; value: string | number; format?: (value: number) => string }[]) =>
  render(StatTiles, { props: { tiles: list } }).body;

describe("numeri in evidenza", () => {
  it("VoiceOver legge subito il valore finale, anche mentre il numero sale", () => {
    const html = tiles([
      { label: "Serie", value: 18 },
      { label: "Volume", value: 2430, format: formatKg },
    ]);
    expect(html).toContain('aria-hidden="true">0<');
    expect(spoken(html)).toBe(`Serie 18 Volume ${formatKg(2430)}`);
  });

  it("i testi già pronti restano fermi", () => {
    const html = tiles([{ label: "Durata", value: "42 min" }]);
    expect(html).not.toContain("aria-hidden");
    expect(spoken(html)).toBe("Durata 42 min");
  });

  it("la grandezza dipende dal valore finale, non da quello di passaggio", () => {
    expect(tiles([{ label: "Volume", value: 12345, format: formatKg }])).toMatch(/class="tiles[^"]*compact/);
    expect(tiles([{ label: "Volume", value: 980, format: formatKg }])).not.toMatch(/class="tiles[^"]*compact/);
  });
});
