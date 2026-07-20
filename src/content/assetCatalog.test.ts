import { describe, expect, it } from "vitest";
import { versionedAssetUrl } from "./assetCatalog";

describe("versioned asset URLs", () => {
  it("cache-busts Pal portraits and atlases with their content revision", () => {
    expect(versionedAssetUrl("/assets/pals/vixy/portrait.png", "content hash"))
      .toBe("/assets/pals/vixy/portrait.png?v=content%20hash");
    expect(versionedAssetUrl("/atlas.webp?scale=2", "abc123"))
      .toBe("/atlas.webp?scale=2&v=abc123");
  });
});
