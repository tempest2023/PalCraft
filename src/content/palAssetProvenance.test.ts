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
});
