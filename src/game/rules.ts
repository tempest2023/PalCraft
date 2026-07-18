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

export function spawnWeightsForHighestTier(highestTier: number): readonly number[] {
  if (highestTier >= 7) return [10, 30, 35, 19, 5, 1];
  if (highestTier === 6) return [20, 40, 30, 9, 1];
  if (highestTier === 5) return [40, 30, 29, 1];
  if (highestTier === 4) return [60, 39, 1];
  return [80, 20];
}

export function launchSpeedForDistance(distance: number) {
  const normalizedDistance = Math.max(0, Math.min(1, distance / 500));
  return 32 + normalizedDistance * 28;
}

export function formatCompactCoins(value: number) {
  const safeValue = Math.max(0, Math.floor(value));
  const compact = (divisor: number, suffix: string) => {
    const scaled = Math.floor((safeValue / divisor) * 100) / 100;
    const text = scaled.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
    return `${text} ${suffix}`;
  };
  if (safeValue >= 1_000_000) return compact(1_000_000, "M");
  if (safeValue >= 1_000) return compact(1_000, "K");
  return String(safeValue);
}

export function chooseSpawnTier(tiers: readonly PalTier[], roll: number, highestTier = 3) {
  const weights = spawnWeightsForHighestTier(highestTier);
  const spawnable = tiers.slice(0, weights.length).map((tier, index) => ({ tier, weight: weights[index] ?? 0 }));
  const total = spawnable.reduce((sum, entry) => sum + entry.weight, 0);
  let cursor = Math.max(0, Math.min(0.999999, roll)) * total;
  for (const entry of spawnable) {
    cursor -= entry.weight;
    if (cursor < 0) return entry.tier;
  }
  return spawnable[0]?.tier ?? tiers[0];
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
