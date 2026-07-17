import { describe, expect, it } from "vitest";
import { SourcePalSchema, SourcePalSnapshotSchema } from "./sourceSchemas";

describe("SourcePalSchema", () => {
  it("accepts incomplete upstream metadata while preserving provenance and raw fields", () => {
    const record = SourcePalSchema.parse({
      provider: "pal-wiki",
      sourceId: "File:Lamball icon.png",
      mappedSpeciesId: "lamball",
      snapshotVersion: "sha1-abc",
      raw: { timestamp: "2026-07-17T00:00:00Z", optionalApiField: null },
    });

    expect(record.displayName).toBeUndefined();
    expect(record.tags).toEqual([]);
    expect(record.raw.optionalApiField).toBeNull();
  });

  it("rejects duplicate source IDs and mixed providers in one snapshot", () => {
    const shared = {
      sourceId: "001",
      snapshotVersion: "v1",
    };
    const result = SourcePalSnapshotSchema.safeParse({
      schemaVersion: 1,
      provider: "pal-db",
      capturedAt: "2026-07-17T00:00:00.000Z",
      records: [
        { ...shared, provider: "pal-db" },
        { ...shared, provider: "pal-wiki" },
      ],
    });

    expect(result.success).toBe(false);
  });
});
