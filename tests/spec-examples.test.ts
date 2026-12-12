/** Gli esempi di file nella specifica devono importarsi davvero. */
import { describe, expect, it } from "vitest";
import specText from "../docs/specifica-funzionale.md?raw";
import { createCatalogExport, parseImportData } from "../src/lib/data/formats";

function jsonExampleAfter(heading: string): unknown {
  const start = specText.indexOf(heading);
  expect(start, `manca la sezione «${heading}»`).toBeGreaterThanOrEqual(0);
  const block = /```json\n([\s\S]*?)```/.exec(specText.slice(start));
  if (!block?.[1]) {
    throw new Error(`Nessun esempio JSON dopo «${heading}».`);
  }
  return JSON.parse(block[1]);
}

describe("esempi della specifica (Appendice B)", () => {
  it("il file di schede v1 si importa", () => {
    const payload = parseImportData(jsonExampleAfter("### File di schede v1 (esempio)"));
    expect(payload.plans).toHaveLength(1);
  });

  it("il file di schede v2 si importa ed è lo stesso esempio del catalogo per l'AI", () => {
    const example = jsonExampleAfter("### File di schede v2 (esempio)");
    expect(parseImportData(example).plans[0]?.exercises.map((entry) => entry.measure)).toEqual([
      "reps",
      "time",
      "cardio",
    ]);
    expect(example).toEqual(createCatalogExport().planImportGuide.example);
  });
});
