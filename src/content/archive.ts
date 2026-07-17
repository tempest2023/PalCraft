import type { MergeRoute, PalTier } from "./schemas";

export function isTierDiscovered(tier: PalTier, discoveredPalIds: ReadonlySet<string>) {
  return tier.tier === 1 || discoveredPalIds.has(tier.palId);
}

export function resolveRouteBestTier(savedBestTier: number | undefined, liveBestTier: number, includeLiveRun: boolean) {
  const saved = Math.max(1, savedBestTier ?? 1);
  return includeLiveRun ? Math.max(saved, liveBestTier) : saved;
}

export function indexRouteNamesByPalId(routeCatalog: readonly MergeRoute[]) {
  const index = new Map<string, string[]>();
  for (const route of routeCatalog) {
    for (const tier of route.tiers) {
      const routeNames = index.get(tier.palId) ?? [];
      if (!routeNames.includes(route.displayName)) routeNames.push(route.displayName);
      index.set(tier.palId, routeNames);
    }
  }
  return index;
}
