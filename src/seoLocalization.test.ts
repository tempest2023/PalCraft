import { describe, expect, it } from "vitest";
import {
  languageFromSeoPath,
  languageFromSystemLocale,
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

  it("maps the system locale to a supported app language", () => {
    expect(languageFromSystemLocale("zh-CN")).toBe("zh-CN");
    expect(languageFromSystemLocale("zh-Hant-TW")).toBe("zh-CN");
    expect(languageFromSystemLocale("ja-JP")).toBe("ja-JP");
    expect(languageFromSystemLocale("en-GB")).toBe("en-US");
    expect(languageFromSystemLocale("fr-FR")).toBe("en-US");
    expect(languageFromSystemLocale(undefined)).toBe("en-US");
  });

  it("keeps the startup copy focused on discovery instead of listing later maps", () => {
    expect(seoContentByLanguage["zh-CN"].intro).toContain("完成订单并探索更多未知的地图");
    expect(seoContentByLanguage["zh-CN"].loading).toBe("捣蛋猫正在准备...");
    expect(seoContentByLanguage["zh-CN"].intro).not.toContain("世界树");
  });
});
