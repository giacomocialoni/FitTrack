import { describe, expect, it } from "vitest";
import { exerciseCatalog } from "../../lib/domain/catalog";
import { poseAnimation } from "./poses";

describe("animazione delle pose", () => {
  it("alterna le due pose quando il sistema non chiede di ridurre il movimento", () => {
    expect(poseAnimation(2, "auto", false)).toBe("playing");
  });

  it("con «Riduci movimento» mostra le pose ferme, finché non si preme play", () => {
    expect(poseAnimation(2, "auto", true)).toBe("paused");
    expect(poseAnimation(2, "play", true)).toBe("playing");
  });

  it("la pausa ferma l'animazione anche senza «Riduci movimento»", () => {
    expect(poseAnimation(2, "pause", false)).toBe("paused");
  });

  it("con una sola posa non c'è niente da animare", () => {
    expect(poseAnimation(1, "auto", false)).toBe("none");
    expect(poseAnimation(1, "play", false)).toBe("none");
  });

  it("nel catalogo ogni esercizio ha una posa, oppure inizio e picco in quest'ordine", () => {
    for (const exercise of exerciseCatalog) {
      const [first, second, ...rest] = exercise.images;
      expect(rest, exercise.id).toEqual([]);
      if (second === undefined) {
        expect(first, exercise.id).toMatch(/-main\.webp$/);
      } else {
        expect(first, exercise.id).toMatch(/-start\.webp$/);
        expect(second, exercise.id).toMatch(/-peak\.webp$/);
      }
    }
  });
});
