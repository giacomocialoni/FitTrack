import { describe, expect, it } from "vitest";
import {
  curveValueAt,
  describeSeries,
  drawnAt,
  nearestIndex,
  niceStep,
  type PlotPoint,
  rangeTicks,
  scaleLinear,
  smoothPath,
  windowPoints,
  zeroBasedTicks,
} from "./charts";

describe("scale dei grafici", () => {
  it("sceglie passi tondi", () => {
    expect(niceStep(0.7)).toBe(1);
    expect(niceStep(1.2)).toBe(2);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(7)).toBe(10);
    expect(niceStep(23)).toBe(50);
    expect(niceStep(0.03)).toBeCloseTo(0.05);
    expect(niceStep(0)).toBe(1);
  });

  it("parte da zero e copre il massimo", () => {
    expect(zeroBasedTicks(3)).toEqual([0, 1, 2, 3]);
    expect(zeroBasedTicks(4)).toEqual([0, 2, 4]);
    expect(zeroBasedTicks(24)).toEqual([0, 10, 20, 30]);
    expect(zeroBasedTicks(0)).toEqual([0, 1]);
    expect(zeroBasedTicks(2)).toEqual([0, 1, 2]);
  });

  it("per i valori lontani dallo zero usa solo l'intervallo utile", () => {
    expect(rangeTicks(76.4, 79.8)).toEqual([76, 78, 80]);
    expect(rangeTicks(80, 80)).toEqual([78, 80, 82]);
    expect(rangeTicks(2.1, 2.45)).toEqual([2, 2.2, 2.4, 2.6]);
  });

  it("converte valori in posizioni e trova il punto più vicino", () => {
    expect(scaleLinear(5, [0, 10], [0, 200])).toBe(100);
    expect(scaleLinear(3, [3, 3], [0, 200])).toBe(100);
    expect(nearestIndex([0, 10, 20, 30], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20, 30], 16)).toBe(2);
    expect(nearestIndex([0, 10, 20, 30], 99)).toBe(3);
    expect(nearestIndex([5], 0)).toBe(0);
  });
});

describe("scala con un'ampiezza minima", () => {
  it("le piccole oscillazioni restano piccole: almeno 4 kg, centrati sulle misure", () => {
    expect(rangeTicks(79.5, 80.1, { minSpan: 4 })).toEqual([78, 80, 82]);
    expect(rangeTicks(80.1, 80.1, { minSpan: 4 })).toEqual([78, 80, 82]);
    expect(rangeTicks(76.4, 79.8, { minSpan: 4 })).toEqual([76, 78, 80]);
  });

  it("oltre l'ampiezza minima segue le misure, che restano dentro la scala", () => {
    expect(rangeTicks(72, 80, { minSpan: 4 })).toEqual([70, 75, 80]);
    expect(rangeTicks(72, 81, { minSpan: 4 })).toEqual([70, 75, 80, 85]);
  });

  it("non scende sotto il minimo possibile", () => {
    expect(rangeTicks(1, 3, { minSpan: 10, floor: 0 })).toEqual([0, 5, 10]);
    expect(rangeTicks(7, 12, { minSpan: 10, floor: 0 })).toEqual([5, 10, 15]);
    expect(rangeTicks(50, 60, { minSpan: 10, floor: 0 })).toEqual([50, 55, 60]);
  });
});

describe("la linea entra dal bordo sinistro", () => {
  const day = 86_400_000;
  const today = new Date(2026, 11, 17).getTime();
  // Peso negli ultimi 7 giorni: una misura ieri e una 8 giorni fa.
  const weights = [
    { t: today - 8 * day, value: 80.6 },
    { t: today - day, value: 80.1 },
  ];
  const from = today - 6 * day;

  it("tiene i punti del periodo e l'ultimo prima", () => {
    expect(windowPoints(weights, from)).toEqual({ points: [weights[1]], before: weights[0] });
    expect(windowPoints(weights, today - 10 * day)).toEqual({ points: weights, before: null });
    expect(windowPoints(weights, today)).toEqual({ points: [], before: weights[1] });
    expect(windowPoints([], from)).toEqual({ points: [], before: null });
  });

  it("sul bordo, con due misure, vale quanto la retta tra le due", () => {
    const line = weights.map((point) => ({ x: point.t, y: point.value }));
    expect(curveValueAt(line, from)).toBeCloseTo(80.6 - 0.5 * (2 / 7), 9);
  });

  it("il disegno parte esattamente dal bordo", () => {
    expect(smoothPath([{ x: -70, y: 10 }, { x: 70, y: 80 }], 0)).toBe("M0.0,45.0C23.3,56.7 46.7,68.3 70.0,80.0");
  });
});

describe("curva morbida", () => {
  const points: PlotPoint[] = [
    { x: 0, y: 10 },
    { x: 10, y: 30 },
    { x: 20, y: 28 },
    { x: 40, y: 60 },
    { x: 45, y: 60 },
    { x: 60, y: 20 },
  ];

  it("passa per ogni misura", () => {
    for (const point of points) {
      expect(curveValueAt(points, point.x)).toBeCloseTo(point.y, 9);
    }
  });

  it("tra due misure non sale né scende oltre i loro valori", () => {
    points.slice(1).forEach((end, index) => {
      const start = points[index] as PlotPoint;
      for (let step = 1; step < 20; step++) {
        const value = curveValueAt(points, start.x + ((end.x - start.x) * step) / 20) ?? Number.NaN;
        expect(value).toBeGreaterThanOrEqual(Math.min(start.y, end.y) - 1e-9);
        expect(value).toBeLessThanOrEqual(Math.max(start.y, end.y) + 1e-9);
      }
    });
  });

  it("fuori dalle misure non ha valore; un punto solo non fa una linea", () => {
    expect(curveValueAt(points, -1)).toBeNull();
    expect(curveValueAt([{ x: 5, y: 7 }], 5)).toBe(7);
    expect(smoothPath([{ x: 5, y: 7 }])).toBe("");
  });
});

describe("la linea che si disegna", () => {
  it("arriva ai punti nell'ordine, dal primo all'ultimo della linea", () => {
    expect(drawnAt(40, 40, 240)).toBe(0);
    expect(drawnAt(240, 40, 240)).toBe(1);
    const times = [40, 90, 140, 190, 240].map((x) => drawnAt(x, 40, 240));
    expect(times).toEqual([...times].sort((first, second) => first - second));
  });

  it("segue la curva dello stile, che parte veloce e rallenta", () => {
    // cubicOut: a metà del tempo la linea è già all'87,5%.
    expect(drawnAt(87.5, 0, 100)).toBeCloseTo(0.5, 10);
  });

  it("un punto solo compare subito", () => {
    expect(drawnAt(120, 120, 120)).toBe(0);
  });
});

describe("il grafico a parole, per VoiceOver", () => {
  const format = (value: number) => `${value} kg`;
  const date = (time: number) => `giorno ${time}`;

  it("dice primo e ultimo valore, minimo, massimo e il valore prima del periodo", () => {
    expect(describeSeries([{ t: 2, value: 80.1 }], { t: 1, value: 80.6 }, format, date)).toBe(
      "80.1 kg il giorno 2; prima del periodo, 80.6 kg il giorno 1",
    );
    expect(
      describeSeries(
        [
          { t: 1, value: 80 },
          { t: 2, value: 79 },
          { t: 3, value: 81 },
        ],
        null,
        format,
        date,
      ),
    ).toBe("da 80 kg il giorno 1 a 81 kg il giorno 3; minimo 79 kg, massimo 81 kg");
    expect(describeSeries([], { t: 1, value: 80.6 }, format, date)).toBe("nessun dato nel periodo; l'ultimo, 80.6 kg il giorno 1");
    expect(describeSeries([], null, format, date)).toBe("nessun dato");
  });
});
