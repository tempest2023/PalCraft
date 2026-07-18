import type { PalTier } from "../content/schemas";

export function getNextTier(tiers: readonly PalTier[], currentTier: number) {
  return tiers.find((tier) => tier.tier === currentTier + 1);
}

export function orderReward(tier: PalTier, routeMultiplier = 1) {
  return Math.round(tier.deliveryValue * routeMultiplier);
}

export function orderTierForIndex(orderIndex: number) {
  if (orderIndex < 5) return 3;
  if (orderIndex < 9) return 4;
  if (orderIndex < 12) return 5;
  if (orderIndex < 14) return 6;
  return 7;
}

export function isMergeContactEligible(relativeSpeed: number, contactTicks: number, maxImmediateRelativeSpeed: number, sustainedContactTicks: number) {
  return (Number.isFinite(relativeSpeed) && relativeSpeed <= maxImmediateRelativeSpeed)
    || contactTicks >= sustainedContactTicks;
}

export function chooseSpawnTier(tiers: readonly PalTier[], roll: number) {
  const spawnable = tiers.filter((tier) => tier.spawnWeight > 0);
  const total = spawnable.reduce((sum, tier) => sum + tier.spawnWeight, 0);
  let cursor = Math.max(0, Math.min(0.999999, roll)) * total;
  for (const tier of spawnable) {
    cursor -= tier.spawnWeight;
    if (cursor < 0) return tier;
  }
  return spawnable[0];
}

export function xorshift32(seed: number) {
  let state = seed || 0x6d2b79f5;
  return {
    next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    },
    getState() {
      return state >>> 0;
    },
  };
}
