import { describe, expect, it } from "vitest";
import indexHtml from "../../../index.html?raw";
import { appearanceHintKey, resolveTheme, themeColors } from "./theme";

describe("tema", () => {
  it("segue la scelta, oppure il sistema in automatico", () => {
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
  });

  it("index.html legge la stessa copia dell'aspetto e usa gli stessi colori", () => {
    expect(indexHtml).toContain(`localStorage.getItem("${appearanceHintKey}")`);
    expect(indexHtml).toContain(`"${themeColors.light}"`);
    expect(indexHtml).toContain(`content="${themeColors.dark}"`);
  });
});
