import { describe, expect, it } from "vitest";
import { dragonRoute } from "./gameContent";
import { compileRouteIndex } from "./routeIndex";

describe("compiled route index", () => {
  it("resolves pal tiers, saved tiers and merge successors without array search", () => {
    const index = compileRouteIndex(dragonRoute);
    expect(index.tierByPalId.get("lamball")).toBe(1);
    expect(index.tierByNumber.get(4)?.palId).toBe("chillette");
    expect(index.nextByTier.get(1)?.palId).toBe("cattiva");
    expect(index.nextByTier.get(7)).toBeUndefined();
  });
});
