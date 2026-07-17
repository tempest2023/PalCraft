import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { TextureAtlasManifestSchema } from "./assetSchemas";
import { applyTextureAtlasUv, indexTextureAtlasEntries, selectTextureAtlasVariant } from "./textureAtlas";

const manifest = TextureAtlasManifestSchema.parse({
  schemaVersion: 1,
  generatedAt: "2026-07-17T00:00:00.000Z",
  sourceHash: "a".repeat(64),
  columns: 2,
  rows: 1,
  paddingRatio: 0.01,
  variants: [
    { id: "compact", scale: 1, cellSize: 128, url: "/atlas-128.png", width: 256, height: 128, contentHash: "b".repeat(64) },
    { id: "retina", scale: 2, cellSize: 256, url: "/atlas-256.png", width: 512, height: 256, contentHash: "c".repeat(64) },
  ],
  entries: [
    { speciesId: "lamball", uv: [0.01, 0.02, 0.49, 0.98] },
    { speciesId: "cattiva", uv: [0.51, 0.02, 0.99, 0.98] },
  ],
});

describe("runtime texture atlas", () => {
  it("selects the smallest sufficient resolution variant", () => {
    expect(selectTextureAtlasVariant(manifest, 1).id).toBe("compact");
    expect(selectTextureAtlasVariant(manifest, 1.5).id).toBe("retina");
    expect(selectTextureAtlasVariant(manifest, 4).id).toBe("retina");
  });

  it("indexes species and remaps plane UVs into one cell", () => {
    const entry = indexTextureAtlasEntries(manifest.entries).get("cattiva");
    expect(entry).toBeDefined();
    const geometry = applyTextureAtlasUv(new THREE.PlaneGeometry(10, 10), entry!);
    const uv = geometry.getAttribute("uv");
    const values = Array.from({ length: uv.count }, (_, index) => [uv.getX(index), uv.getY(index)]);
    expect(Math.min(...values.map(([u]) => u))).toBeCloseTo(0.51);
    expect(Math.max(...values.map(([u]) => u))).toBeCloseTo(0.99);
    expect(Math.min(...values.map(([, v]) => v))).toBeCloseTo(0.02);
    expect(Math.max(...values.map(([, v]) => v))).toBeCloseTo(0.98);
    geometry.dispose();
  });
});
