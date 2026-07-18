import { describe, expect, it } from "vitest";
import { dragonRoute, skyRoute } from "./gameContent";
import { indexRouteNamesByPalId, isTierDiscovered, resolveRouteBestTier } from "./archive";

describe("specimen archive", () => {
  it("always reveals a route starter without leaking undiscovered later tiers", () => {
    const discovered = new Set(["cattiva"]);
    expect(isTierDiscovered(skyRoute.tiers[0], discovered)).toBe(true);
    expect(isTierDiscovered(skyRoute.tiers[1], discovered)).toBe(false);
    expect(isTierDiscovered(dragonRoute.tiers[1], discovered)).toBe(true);
  });

  it("only applies the live best tier while the selected route is active", () => {
    expect(resolveRouteBestTier(2, 6, false)).toBe(2);
    expect(resolveRouteBestTier(2, 6, true)).toBe(6);
    expect(resolveRouteBestTier(undefined, 1, false)).toBe(1);
  });

  it("indexes shared terminal Pals without duplicate route names", () => {
    const index = indexRouteNamesByPalId([dragonRoute, skyRoute]);
    expect(index.get("pengullet")).toEqual([dragonRoute.displayName, skyRoute.displayName]);
  });
});
