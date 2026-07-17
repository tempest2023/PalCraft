import { z } from "zod";

export const AssetSourceSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["official-game-open", "pal-db", "pal-wiki", "derived"]),
  upstreamPath: z.string().min(1),
  upstreamVersion: z.string().min(1),
  importedAt: z.string().datetime(),
});

export const AssetManifestEntrySchema = z.object({
  speciesId: z.string().regex(/^[a-z0-9-]+$/),
  revision: z.string().min(1),
  texture: z.object({
    url: z.string().min(1),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    anchor: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).default([0.5, 0.5]),
    visualBounds: z.tuple([
      z.number().min(0).max(1),
      z.number().min(0).max(1),
      z.number().min(0).max(1),
      z.number().min(0).max(1),
    ]).default([0, 0, 1, 1]),
  }).optional(),
  model: z.object({
    url: z.string().min(1),
    lods: z.array(z.string()).default([]),
    byteLength: z.number().int().nonnegative(),
    triangleCount: z.number().int().nonnegative(),
    nodeCount: z.number().int().nonnegative(),
    meshCount: z.number().int().nonnegative(),
    materialCount: z.number().int().nonnegative(),
    textureCount: z.number().int().nonnegative(),
    boneCount: z.number().int().nonnegative(),
    animationNames: z.array(z.string()),
  }).optional(),
  sourceRef: z.string().min(1),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
}).refine((entry) => entry.texture || entry.model, {
  message: "An asset entry needs a texture, model, or both",
});

export const AssetManifestSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime(),
  entries: z.array(AssetManifestEntrySchema).min(1),
  sources: z.array(AssetSourceSchema).min(1),
}).superRefine((manifest, context) => {
  const entryIds = new Set<string>();
  for (const [index, entry] of manifest.entries.entries()) {
    if (entryIds.has(entry.speciesId)) {
      context.addIssue({ code: "custom", path: ["entries", index, "speciesId"], message: `Duplicate asset species ID: ${entry.speciesId}` });
    }
    entryIds.add(entry.speciesId);
  }
  const sourceIds = new Set<string>();
  for (const [index, source] of manifest.sources.entries()) {
    if (sourceIds.has(source.id)) {
      context.addIssue({ code: "custom", path: ["sources", index, "id"], message: `Duplicate asset source ID: ${source.id}` });
    }
    sourceIds.add(source.id);
  }
  for (const [index, entry] of manifest.entries.entries()) {
    if (!sourceIds.has(entry.sourceRef)) {
      context.addIssue({ code: "custom", path: ["entries", index, "sourceRef"], message: `Missing asset source: ${entry.sourceRef}` });
    }
  }
});

export type AssetManifest = z.infer<typeof AssetManifestSchema>;

export const TextureAtlasVariantSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  scale: z.number().positive(),
  cellSize: z.number().int().positive(),
  url: z.string().min(1),
  width: z.number().int().positive().max(4096),
  height: z.number().int().positive().max(4096),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
});

export const TextureAtlasEntrySchema = z.object({
  speciesId: z.string().regex(/^[a-z0-9-]+$/),
  uv: z.tuple([
    z.number().min(0).max(1),
    z.number().min(0).max(1),
    z.number().min(0).max(1),
    z.number().min(0).max(1),
  ]),
}).superRefine((entry, context) => {
  if (entry.uv[0] >= entry.uv[2] || entry.uv[1] >= entry.uv[3]) {
    context.addIssue({ code: "custom", path: ["uv"], message: "Atlas UV bounds must be ascending" });
  }
});

export const TextureAtlasManifestSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime(),
  sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
  columns: z.number().int().positive(),
  rows: z.number().int().positive(),
  paddingRatio: z.number().min(0).max(0.1),
  variants: z.array(TextureAtlasVariantSchema).min(1),
  entries: z.array(TextureAtlasEntrySchema).min(1),
}).superRefine((manifest, context) => {
  if (new Set(manifest.variants.map((variant) => variant.id)).size !== manifest.variants.length) {
    context.addIssue({ code: "custom", path: ["variants"], message: "Atlas variant IDs must be unique" });
  }
  if (new Set(manifest.entries.map((entry) => entry.speciesId)).size !== manifest.entries.length) {
    context.addIssue({ code: "custom", path: ["entries"], message: "Atlas species IDs must be unique" });
  }
  if (manifest.entries.length > manifest.columns * manifest.rows) {
    context.addIssue({ code: "custom", path: ["entries"], message: "Atlas grid cannot contain all entries" });
  }
});

export type TextureAtlasManifest = z.infer<typeof TextureAtlasManifestSchema>;
export type TextureAtlasEntry = z.infer<typeof TextureAtlasEntrySchema>;
export type TextureAtlasVariant = z.infer<typeof TextureAtlasVariantSchema>;
