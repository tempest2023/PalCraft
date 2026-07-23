import { describe, expect, it } from "vitest";
import type { RuntimeContent } from "../content/runtimeContent";
import { achievements } from "../achievements/catalog";
import { collectGameImageAssets } from "./resourceInventory";

const content = {
  contentHash: "a".repeat(64),
  routes: [
    { tiers: [{ palId: "cattiva" }, { palId: "jetragon" }] },
    { tiers: [{ palId: "cattiva" }] },
  ],
  scenes: [
    { campaign: { sphereAsset: "basic" } },
    { campaign: { sphereAsset: "basic" } },
    { campaign: { sphereAsset: "legend" } },
  ],
} as unknown as RuntimeContent;

describe("resource preloader inventory", () => {
  it("deduplicates content assets and uses the same revisions as runtime views", () => {
    const assets = collectGameImageAssets(content, {
      url: "/assets/pals/texture-atlas-256.webp",
      contentHash: "atlas-hash",
    });

    expect(assets.filter((url) => url.includes("/cattiva/portrait.png?v="))).toHaveLength(1);
    expect(assets).toContain(`/assets/pals/jetragon/portrait.png?v=${"a".repeat(64)}`);
    expect(assets).toContain("/assets/spheres/basic.webp");
    expect(assets).toContain("/assets/spheres/legend.webp");
    expect(assets).toContain("/assets/pals/texture-atlas-256.webp?v=atlas-hash");
    expect(assets.filter((url) => url.startsWith("/assets/achievements/"))).toHaveLength(achievements.length + 1);
    expect(new Set(assets).size).toBe(assets.length);
  });
});
