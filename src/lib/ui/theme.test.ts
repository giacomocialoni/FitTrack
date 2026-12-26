/**
 * Contrasto dei colori dello stile (piano di lavoro §3): livello AA su entrambi i temi.
 * - testo: almeno 4,5:1;
 * - grafici e contorni dei campi: almeno 3:1.
 *
 * E movimento: con "Riduci movimento" tutto è subito al suo posto.
 */
import { cubicOut } from "svelte/easing";
import { describe, expect, it } from "vitest";
import { drawMs } from "./motion.svelte";
import themeCss from "./theme.css?raw";

type Palette = Record<string, string>;

/** Colori esadecimali del primo blocco con quel selettore (fuori dalle media query). */
function colorsOf(selector: string): Palette {
  const start = themeCss.indexOf(`${selector} {`);
  if (start < 0) {
    throw new Error(`Blocco «${selector}» non trovato.`);
  }
  const body = themeCss.slice(start, themeCss.indexOf("}", start));
  const colors: Palette = {};
  for (const match of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    colors[match[1] as string] = (match[2] as string).toLowerCase();
  }
  return colors;
}

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const dark = colorsOf(":root");
const themes: Record<string, Palette> = {
  scuro: dark,
  chiaro: { ...dark, ...colorsOf(':root[data-theme="light"]') },
};

const textPairs: [string, string[]][] = [
  ["text", ["bg", "card", "raised", "fill"]],
  ["text-2", ["bg", "card", "raised", "fill"]],
  ["accent-text", ["bg", "card", "raised", "fill"]],
  ["success", ["bg", "card", "raised"]],
  ["warning", ["bg", "card", "raised"]],
  ["danger", ["bg", "card", "raised"]],
  ["on-accent", ["accent"]],
  ["on-danger", ["danger"]],
];

const graphicPairs: [string, string[]][] = [
  ["accent", ["bg", "card", "raised"]],
  ["control-border", ["bg", "card", "raised"]],
  ["chart-muted", ["bg", "card", "raised"]],
];

describe.each(Object.entries(themes))("tema %s", (_name, palette) => {
  function check(pairs: [string, string[]][], minimum: number) {
    for (const [foreground, backgrounds] of pairs) {
      for (const background of backgrounds) {
        const ratio = contrast(palette[foreground] as string, palette[background] as string);
        expect(ratio, `${foreground} su ${background}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(minimum);
      }
    }
  }

  it("definisce tutti i colori controllati", () => {
    for (const [foreground, backgrounds] of [...textPairs, ...graphicPairs]) {
      for (const name of [foreground, ...backgrounds]) {
        expect(palette[name], `manca --${name}`).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it("il testo ha un contrasto di almeno 4,5:1", () => {
    check(textPairs, 4.5);
  });

  it("grafici e contorni dei campi hanno un contrasto di almeno 3:1", () => {
    check(graphicPairs, 3);
  });
});

describe("movimento", () => {
  /** Durate e distanze definite in un pezzo del foglio di stile. */
  function timesIn(css: string): Record<string, string> {
    return Object.fromEntries([...css.matchAll(/(--(?:duration-[a-z]+|stagger)):\s*(\d+ms)\s*;/g)].map((match) => [match[1], match[2]]));
  }

  const reducedStart = themeCss.indexOf("@media (prefers-reduced-motion: reduce)");
  const normal = timesIn(themeCss.slice(0, reducedStart));
  const reduced = timesIn(themeCss.slice(reducedStart));

  it("con «Riduci movimento» ogni durata e ogni distanza vale zero", () => {
    expect(Object.keys(normal)).toEqual(expect.arrayContaining(["--duration-draw", "--duration-spring", "--stagger"]));
    expect(reduced).toEqual(Object.fromEntries(Object.keys(normal).map((name) => [name, "0ms"])));
  });

  it("i numeri salgono insieme ad anelli e barre: stessa durata e stessa curva", () => {
    expect(normal["--duration-draw"]).toBe(`${drawMs}ms`);

    const points = themeCss.match(/--ease-draw: cubic-bezier\(([^)]+)\)/)?.[1]?.split(",").map(Number) ?? [];
    expect(points).toHaveLength(4);
    const [x1, y1, x2, y2] = points as [number, number, number, number];
    const bezier = (t: number, first: number, second: number) =>
      3 * (1 - t) ** 2 * t * first + 3 * (1 - t) * t ** 2 * second + t ** 3;
    for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      expect(bezier(t, y1, y2)).toBeCloseTo(cubicOut(bezier(t, x1, x2)), 2);
    }
  });
});

describe("calcolo del contrasto", () => {
  it("dà i valori di riferimento", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
});
