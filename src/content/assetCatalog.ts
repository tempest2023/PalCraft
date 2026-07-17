import {
  AssetManifestSchema,
  TextureAtlasManifestSchema,
  type AssetManifest,
  type TextureAtlasManifest,
} from "./assetSchemas";

let manifestPromise: Promise<AssetManifest | null> | null = null;
let textureAtlasPromise: Promise<TextureAtlasManifest | null> | null = null;

export function loadAssetManifest() {
  if (manifestPromise) return manifestPromise;
  manifestPromise = fetch("/assets/pals/asset-manifest.json")
    .then(async (response) => {
      if (!response.ok) return null;
      const parsed = AssetManifestSchema.safeParse(await response.json());
      return parsed.success ? parsed.data : null;
    })
    .catch(() => null);
  return manifestPromise;
}

export function loadTextureAtlasManifest() {
  if (textureAtlasPromise) return textureAtlasPromise;
  textureAtlasPromise = fetch("/assets/pals/texture-atlas.json")
    .then(async (response) => {
      if (!response.ok) return null;
      const parsed = TextureAtlasManifestSchema.safeParse(await response.json());
      return parsed.success ? parsed.data : null;
    })
    .catch(() => null);
  return textureAtlasPromise;
}
