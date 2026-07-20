import { getLayoutVariant } from "../content/sceneCompiler";
import { balanceConfig } from "../content/balanceConfig";
import type { LayoutVariant, MergeRoute, SceneDefinition } from "../content/schemas";
import { chooseSpawnTier, mergeCoinReward, orderReward, xorshift32 } from "../game/rules";

export interface BalanceSimulationOptions {
  maxThrows: number;
  secondsPerThrow: number;
  orderIntervalThrows: number;
  overloadCapacity: number;
}

export interface BalanceRunResult {
  sceneId: string;
  layoutId: string;
  routeId: string;
  seed: number;
  completed: boolean;
  throws: number;
  simulatedSeconds: number;
  merges: number;
  ordersCompleted: number;
  overloadEvents: number;
  peakEntities: number;
  coinsEarned: number;
  terminalTier: number;
}

export interface BalanceSummary {
  sceneId: string;
  layoutId: string;
  routeId: string;
  runs: number;
  completionRate: number;
  averageSeconds: number;
  p90Seconds: number;
  averageThrows: number;
  averageCoins: number;
  averageOrders: number;
  overloadRunRate: number;
  averageOverloads: number;
  peakEntities: number;
}

export const defaultSimulationOptions: BalanceSimulationOptions = {
  maxThrows: 360,
  secondsPerThrow: 1.45,
  orderIntervalThrows: 12,
  overloadCapacity: 10,
};

function difficultyFactor(route: MergeRoute) {
  if (route.difficulty === "easy") return { time: 0.94, merge: 0.05, capacity: 1 };
  if (route.difficulty === "hard") return { time: 1.08, merge: -0.06, capacity: -1 };
  return { time: 1, merge: 0, capacity: 0 };
}

function sceneFactor(scene: SceneDefinition) {
  switch (scene.modifier.type) {
    case "flow-zone": return { time: 1.05, merge: -0.08, capacity: -1 };
    case "impulse-zone": return { time: 1.08, merge: -0.12, capacity: -2 };
    case "reward-zone": return { time: 0.98, merge: 0.02, capacity: 1 };
    case "surface-friction": {
      if (scene.modifier.strength < 1) return { time: 1.04, merge: -0.1, capacity: -1 };
      if (scene.modifier.strength > 1) return { time: 1.03, merge: -0.06, capacity: 0 };
      return { time: 1, merge: 0, capacity: 0 };
    }
  }
}

function layoutFactor(layout: LayoutVariant) {
  const obstacles = layout.staticBodies.length;
  return {
    time: 1 + obstacles * 0.018,
    merge: -obstacles * 0.025,
    capacity: obstacles >= 2 ? -1 : 0,
  };
}

function activeEntityCount(inventory: readonly number[]) {
  return inventory.reduce((sum, count) => sum + count, 0);
}

function lowestOccupiedTier(inventory: readonly number[]) {
  return inventory.findIndex((count) => count > 0);
}

function highestOccupiedTier(inventory: readonly number[]) {
  for (let tierIndex = inventory.length - 1; tierIndex >= 0; tierIndex -= 1) {
    if (inventory[tierIndex] > 0) return tierIndex;
  }
  return 0;
}

function deliverOrder(
  route: MergeRoute,
  scene: SceneDefinition,
  inventory: number[],
  roll: number,
) {
  const highestTierIndex = highestOccupiedTier(inventory);
  const maxOrderTierIndex = Math.min(2, highestTierIndex);
  const candidates = route.tiers.slice(0, maxOrderTierIndex + 1);
  const target = candidates[Math.floor(roll * candidates.length)] ?? candidates[0];
  const inventoryIndex = target.tier - 1;
  if (inventory[inventoryIndex] <= 0) return 0;
  inventory[inventoryIndex] -= 1;
  const sceneMultiplier = scene.modifier.type === "reward-zone" ? scene.modifier.strength : 1;
  return orderReward(target, route.rewardMultiplier * sceneMultiplier);
}

function resolveMergePass(
  route: MergeRoute,
  inventory: number[],
  mergeChance: number,
  roll: () => number,
) {
  let merges = 0;
  let coins = 0;
  for (let tierIndex = 0; tierIndex < route.tiers.length - 1; tierIndex += 1) {
    let attempts = 0;
    while (inventory[tierIndex] >= 2 && attempts < 3) {
      attempts += 1;
      if (roll() > mergeChance) break;
      inventory[tierIndex] -= 2;
      inventory[tierIndex + 1] += 1;
      merges += 1;
      coins += mergeCoinReward(route.tiers[tierIndex + 1].tier, 1, balanceConfig.economy.mergeCoinsPerTier);
    }
  }
  return { merges, coins };
}

export function simulateBalanceRun(
  route: MergeRoute,
  scene: SceneDefinition,
  seed: number,
  options: Partial<BalanceSimulationOptions> = {},
  layout: LayoutVariant = getLayoutVariant(scene),
): BalanceRunResult {
  const config = { ...defaultSimulationOptions, ...options };
  const random = xorshift32(seed);
  const inventory = Array.from({ length: route.tiers.length }, () => 0);
  const routeTuning = difficultyFactor(route);
  const sceneTuning = sceneFactor(scene);
  const layoutTuning = layoutFactor(layout);
  const mergeChance = Math.max(0.52, Math.min(0.94, 0.82 + routeTuning.merge + sceneTuning.merge + layoutTuning.merge));
  const overloadCapacity = Math.max(8, config.overloadCapacity + routeTuning.capacity + sceneTuning.capacity + layoutTuning.capacity);
  const secondsPerThrow = config.secondsPerThrow * routeTuning.time * sceneTuning.time * layoutTuning.time;
  let throws = 0;
  let merges = 0;
  let ordersCompleted = 0;
  let overloadEvents = 0;
  let peakEntities = 0;
  let coinsEarned = 0;
  let terminalTier = 1;

  while (throws < config.maxThrows && inventory[route.tiers.length - 1] === 0) {
    throws += 1;
    const spawned = chooseSpawnTier(route.tiers, random.next());
    inventory[spawned.tier - 1] += 1;

    const skillAssisted = throws % 14 === 0 ? 0.1 : 0;
    const resolved = resolveMergePass(route, inventory, Math.min(0.98, mergeChance + skillAssisted), () => random.next());
    merges += resolved.merges;
    coinsEarned += resolved.coins;

    if (throws % config.orderIntervalThrows === 0) {
      const reward = deliverOrder(route, scene, inventory, random.next());
      if (reward > 0) {
        ordersCompleted += 1;
        coinsEarned += reward;
      }
    }

    let entities = activeEntityCount(inventory);
    peakEntities = Math.max(peakEntities, entities);
    if (entities > overloadCapacity) {
      overloadEvents += 1;
      for (let removed = 0; removed < 2; removed += 1) {
        const victimIndex = lowestOccupiedTier(inventory);
        if (victimIndex >= 0) inventory[victimIndex] -= 1;
      }
      entities = activeEntityCount(inventory);
    }
    terminalTier = Math.max(terminalTier, highestOccupiedTier(inventory) + 1);
  }

  const completed = inventory[route.tiers.length - 1] > 0;
  return {
    sceneId: scene.id,
    layoutId: layout.id,
    routeId: route.id,
    seed: seed >>> 0,
    completed,
    throws,
    simulatedSeconds: Number((throws * secondsPerThrow).toFixed(2)),
    merges,
    ordersCompleted,
    overloadEvents,
    peakEntities,
    coinsEarned,
    terminalTier,
  };
}

function percentile(sortedValues: readonly number[], fraction: number) {
  if (sortedValues.length === 0) return 0;
  return sortedValues[Math.min(sortedValues.length - 1, Math.ceil(sortedValues.length * fraction) - 1)];
}

function average(values: readonly number[]) {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function summarizeBalanceRuns(results: readonly BalanceRunResult[]): BalanceSummary {
  if (results.length === 0) throw new Error("Cannot summarize an empty balance run set");
  const completed = results.filter((result) => result.completed);
  const completionTimes = completed.map((result) => result.simulatedSeconds).sort((a, b) => a - b);
  return {
    sceneId: results[0].sceneId,
    layoutId: results[0].layoutId,
    routeId: results[0].routeId,
    runs: results.length,
    completionRate: completed.length / results.length,
    averageSeconds: Number(average(completionTimes).toFixed(2)),
    p90Seconds: percentile(completionTimes, 0.9),
    averageThrows: Number(average(results.map((result) => result.throws)).toFixed(2)),
    averageCoins: Number(average(results.map((result) => result.coinsEarned)).toFixed(2)),
    averageOrders: Number(average(results.map((result) => result.ordersCompleted)).toFixed(2)),
    overloadRunRate: results.filter((result) => result.overloadEvents > 0).length / results.length,
    averageOverloads: Number(average(results.map((result) => result.overloadEvents)).toFixed(2)),
    peakEntities: Math.max(...results.map((result) => result.peakEntities)),
  };
}

export function simulateBalanceMatrix(
  routes: readonly MergeRoute[],
  scenes: readonly SceneDefinition[],
  runsPerCombination = 100,
  baseSeed = 0x50414c,
) {
  const summaries: BalanceSummary[] = [];
  for (const scene of scenes) {
    for (const layout of scene.layoutVariants) {
      for (const routeId of scene.approvedRouteIds) {
        const route = routes.find((candidate) => candidate.id === routeId);
        if (!route) continue;
        const runs = Array.from({ length: runsPerCombination }, (_, index) =>
          simulateBalanceRun(route, scene, (baseSeed + index * 0x9e3779b9 + summaries.length * 7919) >>> 0, {}, layout));
        summaries.push(summarizeBalanceRuns(runs));
      }
    }
  }
  return summaries;
}
