import { describe, expect, it } from "vitest";
import { resolvePersistenceConflict } from "./persistence";

describe("cross-platform persistence resolution", () => {
  it("restores the newest valid platform primary or backup", () => {
    expect(resolvePersistenceConflict(
      { value: "local", updatedAt: 10 },
      [{ value: "primary", updatedAt: 20 }, { value: "backup", updatedAt: 30 }],
      0,
    )).toEqual({ action: "platform-to-local", record: { value: "backup", updatedAt: 30 } });
  });

  it("mirrors a newer browser cache to the platform", () => {
    expect(resolvePersistenceConflict(
      { value: "local", updatedAt: 40 },
      [{ value: "platform", updatedAt: 30 }],
      0,
    )).toEqual({ action: "local-to-platform", record: { value: "local", updatedAt: 40 } });
  });

  it("keeps equal copies without a redundant write", () => {
    expect(resolvePersistenceConflict(
      { value: "same", updatedAt: 30 },
      [{ value: "same", updatedAt: 30 }],
      0,
    )).toEqual({ action: "none" });
  });

  it("prevents a deleted run from being resurrected by an older platform copy", () => {
    expect(resolvePersistenceConflict(
      null,
      [{ value: "stale-run", updatedAt: 50 }],
      51,
    )).toEqual({ action: "delete-platform" });
  });

  it("uses the platform when the local cache is invalid or absent", () => {
    expect(resolvePersistenceConflict(
      null,
      [{ value: "valid-backup", updatedAt: 12 }],
      0,
    )).toEqual({ action: "platform-to-local", record: { value: "valid-backup", updatedAt: 12 } });
  });
});
