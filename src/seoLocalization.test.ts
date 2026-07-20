import { describe, expect, it } from "vitest";
import {
  languageFromSeoPath,
  seoContentByLanguage,
  supportedLanguages,
} from "./seoLocalization";

describe("localized SEO content", () => {
  it("provides a unique crawlable path and useful keywords for every game language", () => {
    const paths = supportedLanguages.map((language) => seoContentByLanguage[language].path);
    expect(new Set(paths).size).toBe(supportedLanguages.length);

    for (const language of supportedLanguages) {
      const content = seoContentByLanguage[language];
      expect(content.title.length).toBeGreaterThan(20);
      expect(content.description.length).toBeGreaterThan(50);
      expect(content.intro.length).toBeGreaterThan(50);
      expect(content.keywords.length).toBeGreaterThanOrEqual(6);
      expect(content.keywords).toContain("PalCraft");
    }
  });

  it("maps localized URLs back to the matching runtime language", () => {
    expect(languageFromSeoPath("/")).toBe("zh-CN");
    expect(languageFromSeoPath("/ja/")).toBe("ja-JP");
    expect(languageFromSeoPath("/en/guide")).toBe("en-US");
    expect(languageFromSeoPath("/assets/game-icon.png")).toBeNull();
  });
});
