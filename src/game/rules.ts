import type { PalTier } from "../content/schemas";
import { translate, type Language } from "../i18n";

const PAL_PHYSICS_MASS_BY_TIER = [4.5, 7, 10, 15, 21, 29, 38] as const;
const LAUNCHER_SAFETY_RADIUS = 88;
const LAUNCHER_SAFETY_BASE_FORCE = 0.00018;
const LAUNCHER_SAFETY_PENETRATION_FORCE = 0.0012;

/**
 * Gameplay mass is intentionally independent from rendered/collision size.
 * This keeps large late-tier Pals visually imposing without making them
 * effectively immovable by the launcher or board skills.
 */
export function palPhysicsMass(tier: number) {
  const normalizedTier = Math.max(1, Math.floor(tier));
  return PAL_PHYSICS_MASS_BY_TIER[normalizedTier - 1]
    ?? PAL_PHYSICS_MASS_BY_TIER[PAL_PHYSICS_MASS_BY_TIER.length - 1] + (normalizedTier - PAL_PHYSICS_MASS_BY_TIER.length) * 9;
}

export function launcherSafetyForce(
  positionX: number,
  positionY: number,
  collisionRadius: number,
  mass: number,
  launcherX: number,
  launcherY: number,
  tieBreaker = 0,
) {
  const deltaX = positionX - launcherX;
  const deltaY = positionY - launcherY;
  const clearance = LAUNCHER_SAFETY_RADIUS + collisionRadius;
  const distanceSquared = deltaX * deltaX + deltaY * deltaY;
  if (distanceSquared >= clearance * clearance) return null;
  const distance = Math.max(1, Math.sqrt(distanceSquared));
  const penetration = 1 - distance / clearance;
  const lateralFallback = tieBreaker % 2 === 0 ? 0.28 : -0.28;
  const directionX = Math.abs(deltaX) < 2 ? lateralFallback : deltaX / distance;
  const directionY = Math.min(-0.48, deltaY / distance);
  const directionLength = Math.hypot(directionX, directionY);
  const force = (LAUNCHER_SAFETY_BASE_FORCE + penetration * LAUNCHER_SAFETY_PENETRATION_FORCE) * mass;
  return {
    x: directionX / directionLength * force,
    y: directionY / directionLength * force,
  };
}

export function getNextTier(tiers: readonly PalTier[], currentTier: number) {
  return tiers.find((tier) => tier.tier === currentTier + 1);
}

export function orderReward(tier: PalTier, routeMultiplier = 1) {
  return Math.round(tier.deliveryValue * routeMultiplier * 0.25);
}

export function orderTierForIndex(orderIndex: number) {
  if (orderIndex < 5) return 3;
  if (orderIndex < 9) return 4;
  if (orderIndex < 12) return 5;
  if (orderIndex < 14) return 6;
  return 7;
}

export function buildOrderTierPlan(targetOrders: number, random: () => number, firstTier?: number) {
  const earlyCounts = new Map<number, number>([[3, 5], [4, 4], [5, 3]]);
  const plan: number[] = [];
  const earlyOrderCount = Math.min(targetOrders, 12);

  if (earlyOrderCount > 0 && firstTier !== undefined && (earlyCounts.get(firstTier) ?? 0) > 0) {
    plan.push(firstTier);
    earlyCounts.set(firstTier, (earlyCounts.get(firstTier) ?? 1) - 1);
  }

  while (plan.length < earlyOrderCount) {
    const previous = plan[plan.length - 1];
    const nonRepeating = [...earlyCounts]
      .filter(([, count]) => count > 0)
      .filter(([tier]) => tier !== previous || [...earlyCounts].every(([candidate, count]) => candidate === tier || count === 0));
    const requiredNext = nonRepeating.find(([tier, count]) => {
      const otherRemaining = [...earlyCounts].reduce((sum, [candidate, candidateCount]) => sum + (candidate === tier ? 0 : candidateCount), 0);
      return count > otherRemaining;
    });
    const available = requiredNext ? [requiredNext] : nonRepeating;
    const total = available.reduce((sum, [, count]) => sum + count, 0);
    let cursor = Math.max(0, Math.min(0.999999, random())) * total;
    let selectedTier = available[available.length - 1]?.[0] ?? 3;
    for (const [tier, count] of available) {
      cursor -= count;
      if (cursor < 0) {
        selectedTier = tier;
        break;
      }
    }
    plan.push(selectedTier);
    earlyCounts.set(selectedTier, (earlyCounts.get(selectedTier) ?? 1) - 1);
  }

  while (plan.length < targetOrders) plan.push(orderTierForIndex(plan.length));
  return plan;
}

export function isDoubleOrderRoll(roll: number) {
  return Math.max(0, Math.min(0.999999, roll)) < 0.1;
}

export function mergeCoinReward(tier: number, combo: number, coinsPerTier: number) {
  if (tier < 6) return 0;
  return Math.round(tier * Math.max(1, combo) * coinsPerTier);
}

export function tierRarityLabel(tier: number, languageOrIndex: Language | number = "zh-CN") {
  const language = typeof languageOrIndex === "string" ? languageOrIndex : "zh-CN";
  if (tier >= 7) return translate(language, "神话");
  if (tier === 6) return translate(language, "传说");
  if (tier === 5) return translate(language, "史诗");
  if (tier === 4) return translate(language, "稀有");
  return translate(language, "普通");
}

export function canMergeOnContact(firstTier: number, secondTier: number, hasNextTier: boolean) {
  return firstTier === secondTier && hasNextTier;
}

export function spawnWeightsForHighestTier(highestTier: number): readonly number[] {
  if (highestTier >= 7) return [10, 30, 35, 19, 5, 1];
  if (highestTier === 6) return [20, 40, 30, 9, 1];
  if (highestTier === 5) return [40, 30, 29, 1];
  if (highestTier === 4) return [60, 39, 1];
  return [80, 20];
}

export function launchSpeedForDistance(distance: number, powerScale = 1) {
  const normalizedDistance = Math.max(0, Math.min(1, distance / 500));
  return (32 + normalizedDistance * 28) * Math.max(0, powerScale);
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
