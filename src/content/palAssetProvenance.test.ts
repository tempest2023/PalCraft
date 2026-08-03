import { describe, expect, it } from "vitest";
import assetManifestJson from "../../public/assets/pals/asset-manifest.json";
import { AssetManifestSchema } from "./assetSchemas";

const expectedPalDbPortraits = {
  celaray: "https://cdn.paldb.cc/image/Pal/Texture/PalIcon/Normal/T_FlyingManta_icon_normal.webp",
  surfent: "https://cdn.paldb.cc/image/Pal/Texture/PalIcon/Normal/T_Serpent_icon_normal.webp",
  jormuntide: "https://cdn.paldb.cc/image/Pal/Texture/PalIcon/Normal/T_Umihebi_icon_normal.webp",
} as const;

describe("Pal portrait provenance", () => {
  it("keeps the corrected tide route portraits mapped to their paldb.cc species", () => {
    const manifest = AssetManifestSchema.parse(assetManifestJson);
    const sourcesById = new Map(manifest.sources.map((source) => [source.id, source]));

    for (const [speciesId, upstreamPath] of Object.entries(expectedPalDbPortraits)) {
      const entry = manifest.entries.find((candidate) => candidate.speciesId === speciesId);
      expect(entry, `missing asset entry for ${speciesId}`).toBeDefined();

      const source = entry ? sourcesById.get(entry.sourceRef) : undefined;
      expect(source, `missing source for ${speciesId}`).toMatchObject({
        type: "pal-db",
        upstreamPath,
      });
      expect(entry?.texture).toMatchObject({ width: 128, height: 128 });
    }
  });

  it("keeps the existing Astralym portrait under the corrected species ID", () => {
    const manifest = AssetManifestSchema.parse(assetManifestJson);
    const astralym = manifest.entries.find((entry) => entry.speciesId === "astralym");

    expect(astralym?.texture?.url).toBe("/assets/pals/astralym/portrait.png");
    expect(astralym?.contentHash).toBe("7658744efe0aa6a0b2b49f67db2a542c2e56f0e7306c4e1342ff84e72e144572");
    expect(manifest.entries.some((entry) => entry.speciesId === "xenolord")).toBe(false);
  });

  it("uses the complete original Relaxaurus render instead of the electric variant", () => {
    const manifest = AssetManifestSchema.parse(assetManifestJson);
    const entry = manifest.entries.find((candidate) => candidate.speciesId === "relaxaurus");
    const source = manifest.sources.find((candidate) => candidate.id === entry?.sourceRef);

    expect(entry?.texture).toMatchObject({
      url: "/assets/pals/relaxaurus/portrait.png",
      width: 402,
      height: 583,
    });
    expect(source).toMatchObject({
      type: "pal-wiki",
      upstreamPath: "https://palworld.wiki.gg/wiki/File:Relaxaurus.png",
    });
    expect(manifest.entries.some((candidate) => candidate.speciesId === "relaxaurus-lux")).toBe(false);
  });
});
