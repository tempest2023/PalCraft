import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mainlineScenes } from "../content/gameContent";
import { inspectGlb } from "../content/modelInspector";
import { sceneDecorationAssetUrls, sceneDecorationPlacements } from "./sceneDecorationAssets";

function materialNames(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.slice(20, 20 + jsonLength))) as { materials?: Array<{ name?: string }> };
  return (json.materials ?? []).map((material) => material.name ?? "");
}

function primitiveCount(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.slice(20, 20 + jsonLength))) as { meshes?: Array<{ primitives?: unknown[] }> };
  return (json.meshes ?? []).reduce((total, mesh) => total + (mesh.primitives?.length ?? 0), 0);
}

describe("scene decoration assets", () => {
  it("ships every selected CC0 model as a compact valid texture-free GLB", () => {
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
    expect(totalBytes).toBeLessThan(2_000_000);
  });

  it("assigns every mainline map to both clusters with explicit material colors", () => {
    const assetMaterials = new Map<string, string[]>();
    for (const url of Object.values(sceneDecorationAssetUrls)) {
      const path = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      assetMaterials.set(url, materialNames(new Uint8Array(readFileSync(path))));
    }

    for (const scene of mainlineScenes) {
      const placements = sceneDecorationPlacements(scene.id);
      expect(placements.length, scene.id).toBeGreaterThanOrEqual(6);
      expect(new Set(placements.map((placement) => placement.cluster)), scene.id).toEqual(new Set(["left", "right"]));
      expect(new Set(placements.map((placement) => placement.type)).size, scene.id).toBeGreaterThanOrEqual(3);
      for (const placement of placements) {
        const url = sceneDecorationAssetUrls[placement.asset];
        for (const materialName of assetMaterials.get(url) ?? []) {
          expect(materialName in placement.materials || "_defaultMat" in placement.materials, `${scene.id}:${placement.type}:${materialName}`).toBe(true);
        }
      }
    }
  });

  it("uses a different prop composition on the left and right of every map", () => {
    for (const scene of mainlineScenes) {
      const placements = sceneDecorationPlacements(scene.id);
      const signature = (cluster: "left" | "right") => placements
        .filter((placement) => placement.cluster === cluster)
        .map((placement) => `${placement.asset}:${placement.type}:${placement.slot}`)
        .sort();
      expect(signature("left"), scene.id).not.toEqual(signature("right"));
    }
  });

  it("keeps every map below the solid geometry and draw-call budgets", () => {
    const metrics = new Map<string, { triangles: number; primitives: number }>();
    for (const url of Object.values(sceneDecorationAssetUrls)) {
      const path = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      const bytes = new Uint8Array(readFileSync(path));
      metrics.set(url, { triangles: inspectGlb(bytes).triangleCount, primitives: primitiveCount(bytes) });
    }

    for (const scene of mainlineScenes) {
      let triangles = 0;
      let drawCalls = 0;
      for (const placement of sceneDecorationPlacements(scene.id)) {
        const asset = metrics.get(sceneDecorationAssetUrls[placement.asset])!;
        triangles += asset.triangles;
        drawCalls += asset.primitives;
      }
      expect(triangles, scene.id).toBeLessThan(25_000);
      expect(drawCalls, scene.id).toBeLessThanOrEqual(20);
    }
  });

  it("does not expose the retired ambiguous assets", () => {
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("grassLarge");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("coralBranch");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("ruinRing");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("ruinObelisk");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("worldTree");
  });
});
