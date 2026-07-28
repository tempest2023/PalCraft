import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { inspectGlb } from "../content/modelInspector";
import { mainlineScenes } from "../content/gameContent";
import { sceneDecorationAssetUrls, sceneDecorationPlacements } from "./sceneDecorationAssets";

describe("scene decoration assets", () => {
  it("ships every selected CC0 model as a compact valid GLB", () => {
    let totalBytes = 0;
    for (const url of Object.values(sceneDecorationAssetUrls)) {
      const path = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      const bytes = new Uint8Array(readFileSync(path));
      const inspection = inspectGlb(bytes);
      totalBytes += inspection.byteLength;

      expect(inspection.gltfVersion, url).toBe("2.0");
      expect(inspection.triangleCount, url).toBeGreaterThan(0);
      expect(inspection.triangleCount, url).toBeLessThan(1_500);
      expect(inspection.materialCount, url).toBeGreaterThan(0);
      expect(inspection.textureCount, url).toBe(0);
    }
    expect(totalBytes).toBeLessThan(400_000);
  });

  it("assigns at least six concrete model placements to every mainline map", () => {
    for (const scene of mainlineScenes) {
      const placements = sceneDecorationPlacements(scene.id);
      expect(placements.length, scene.id).toBeGreaterThanOrEqual(6);
      expect(new Set(placements.map((placement) => placement.type)).size, scene.id).toBeGreaterThanOrEqual(2);
    }
  });
});
