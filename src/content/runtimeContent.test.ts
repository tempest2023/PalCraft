import { describe, expect, it } from "vitest";
import { gameContent } from "./gameContent";
import { hashRuntimeContentPayload, verifyRuntimeContent } from "./runtimeContent";

describe("runtime content artifact", () => {
  it("accepts a canonical hash and rejects tampering", async () => {
    const payload = {
      schemaVersion: 1 as const,
      contentVersion: gameContent.version,
      routes: [...gameContent.routes],
      scenes: [...gameContent.scenes],
    };
    const contentHash = await hashRuntimeContentPayload(payload);
    await expect(verifyRuntimeContent({ ...payload, contentHash })).resolves.toMatchObject({ contentHash });
    await expect(verifyRuntimeContent({ ...payload, contentVersion: "tampered", contentHash })).rejects.toThrow(/integrity/);
  });
});
