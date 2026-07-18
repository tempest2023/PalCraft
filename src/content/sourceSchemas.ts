import { z } from "zod";

export const SourcePalSchema = z.object({
  provider: z.enum(["official-game-open", "pal-db", "pal-wiki"]),
  sourceId: z.string().min(1),
  mappedSpeciesId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  snapshotVersion: z.string().min(1),
  displayName: z.string().min(1).optional(),
  sourceUrl: z.url().optional(),
  assetUrl: z.url().optional(),
  tags: z.array(z.string()).default([]),
  raw: z.record(z.string(), z.unknown()).default({}),
});

export const SourcePalSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  provider: SourcePalSchema.shape.provider,
  capturedAt: z.string().datetime(),
  records: z.array(SourcePalSchema),
}).superRefine((snapshot, context) => {
  const ids = new Set<string>();
  for (const [index, record] of snapshot.records.entries()) {
    if (record.provider !== snapshot.provider) {
      context.addIssue({
        code: "custom",
        path: ["records", index, "provider"],
        message: "Source record provider must match its snapshot",
      });
    }
    if (ids.has(record.sourceId)) {
      context.addIssue({
        code: "custom",
        path: ["records", index, "sourceId"],
        message: `Duplicate source record ID: ${record.sourceId}`,
      });
    }
    ids.add(record.sourceId);
  }
});

export type SourcePal = z.infer<typeof SourcePalSchema>;
export type SourcePalSnapshot = z.infer<typeof SourcePalSnapshotSchema>;
