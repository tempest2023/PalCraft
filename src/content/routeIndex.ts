import type { MergeRoute, PalTier } from "./schemas";

export interface CompiledRouteIndex {
  route: MergeRoute;
  tierByPalId: ReadonlyMap<string, number>;
  tierByNumber: ReadonlyMap<number, PalTier>;
  nextByTier: ReadonlyMap<number, PalTier>;
}

export function compileRouteIndex(route: MergeRoute): CompiledRouteIndex {
  const tierByPalId = new Map<string, number>();
  const tierByNumber = new Map<number, PalTier>();
  const nextByTier = new Map<number, PalTier>();

  for (const tier of route.tiers) {
    tierByPalId.set(tier.palId, tier.tier);
    tierByNumber.set(tier.tier, tier);
  }
  for (const tier of route.tiers) {
    const next = tierByNumber.get(tier.tier + 1);
    if (next) nextByTier.set(tier.tier, next);
  }

  return { route, tierByPalId, tierByNumber, nextByTier };
}
