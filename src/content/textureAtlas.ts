import * as THREE from "three";
import type { TextureAtlasEntry, TextureAtlasManifest, TextureAtlasVariant } from "./assetSchemas";

export function selectTextureAtlasVariant(manifest: TextureAtlasManifest, devicePixelRatio: number): TextureAtlasVariant {
  const variants = [...manifest.variants].sort((left, right) => left.scale - right.scale);
  const targetScale = Math.max(1, Math.min(2, Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1));
  return variants.find((variant) => variant.scale >= targetScale) ?? variants[variants.length - 1];
}

export function indexTextureAtlasEntries(entries: readonly TextureAtlasEntry[]) {
  return new Map(entries.map((entry) => [entry.speciesId, entry]));
}

export function applyTextureAtlasUv(geometry: THREE.PlaneGeometry, entry: TextureAtlasEntry) {
  const uv = geometry.getAttribute("uv");
  const [u0, v0, u1, v1] = entry.uv;
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(
      index,
      u0 + uv.getX(index) * (u1 - u0),
      v0 + uv.getY(index) * (v1 - v0),
    );
  }
  uv.needsUpdate = true;
  return geometry;
}
