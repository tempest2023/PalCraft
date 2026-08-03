import { describe, expect, it } from "vitest";
import { gameContent } from "./content/gameContent";
import { getPalDexNumber, getPalName, localizeRuntimeContent, translate } from "./i18n";

const runtimeContent = {
  schemaVersion: 1 as const,
  contentVersion: gameContent.version,
  contentHash: "0".repeat(64),
  routes: gameContent.routes,
  scenes: gameContent.scenes,
};

describe("localization", () => {
  it("uses the current paldb.cc names for each supported language", () => {
    expect(getPalName("celaray", "zh-CN")).toBe("鲁米儿");
    expect(getPalName("surfent", "zh-CN")).toBe("滑水蛇");
    expect(getPalName("jormuntide", "ja-JP")).toBe("レヴィドラ");
    expect(getPalName("moonqueen", "en-US")).toBe("Selyne");
    expect(getPalName("relaxaurus", "zh-CN")).toBe("佩克龙");
    expect(getPalDexNumber("relaxaurus")).toBe("094");
    expect(getPalName("astralym", "zh-CN")).toBe("枯星龙");
    expect(getPalName("astralym", "ja-JP")).toBe("ゼロヴァース");
    expect(getPalDexNumber("astralym")).toBe("204");
    for (const pal of gameContent.routes.flatMap((route) => route.tiers)) {
      expect(getPalName(pal.palId, "zh-CN", "")).not.toBe("");
      expect(getPalName(pal.palId, "ja-JP", "")).not.toBe("");
      expect(getPalName(pal.palId, "en-US", "")).not.toBe("");
      expect(getPalDexNumber(pal.palId)).toMatch(/^\d{3}B?$/);
    }
  });

  it("localizes route Pals, maps, stories, and modifiers without changing stable IDs", () => {
    const localized = localizeRuntimeContent(runtimeContent, "en-US");
    const route = localized.routes.find((entry) => entry.id === "world-tree-route");
    const scene = localized.scenes.find((entry) => entry.id === "world-tree");

    expect(route?.tiers.map((tier) => tier.palId)).toEqual([
      "cattiva", "chillette", "relaxaurus", "moonqueen", "astegon", "jetragon", "astralym",
    ]);
    expect(route?.tiers[route.tiers.length - 1]?.displayName).toBe("Astralym");
    expect(route?.displayName).toBe("Crown of the Last Star");
    expect(scene?.displayName).toBe("World Tree");
    expect(scene?.campaign.story).toContain("Astralym");
    expect(scene?.modifier.label).toBe("Canopy blessing");
    expect(scene?.id).toBe("world-tree");
  });

  it("formats translated variables", () => {
    expect(translate("ja-JP", "下一只改为 {pal}", { pal: "モコロン" })).toBe("次のパルをモコロンに変更");
  });

  it("localizes the app version label", () => {
    expect(translate("en-US", "应用版本")).toBe("App version");
    expect(translate("ja-JP", "应用版本")).toBe("アプリバージョン");
  });

  it("keeps English home menu labels compact", () => {
    expect([
      translate("en-US", "帕鲁图鉴"),
      translate("en-US", "功能台"),
      translate("en-US", "合成路径"),
      translate("en-US", "成就"),
      translate("en-US", "玩法说明"),
    ]).toEqual(["Paldeck", "Upgrades", "Routes", "Awards", "Guide"]);
  });
});
