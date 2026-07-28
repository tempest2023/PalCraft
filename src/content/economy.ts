import { balanceConfig } from "./balanceConfig";
import type { MergeRoute, SceneDefinition } from "./schemas";

export function orderTierForIndex(orderIndex: number) {
  if (orderIndex < 5) return 3;
  if (orderIndex < 9) return 4;
  if (orderIndex < 12) return 5;
  if (orderIndex < 14) return 6;
  return 7;
}

export function orderCoinsForTier(tier: number, multiplier = 1) {
  const baseCoins = balanceConfig.economy.orderCoinsByTier[Math.max(0, Math.floor(tier) - 1)] ?? 0;
  return Math.round(baseCoins * Math.max(0, multiplier));
}

export function mergeCoinsForTier(tier: number, combo: number) {
  const baseCoins = balanceConfig.economy.mergeCoinsByTier[Math.max(0, Math.floor(tier) - 1)] ?? 0;
  const comboIndex = Math.min(balanceConfig.economy.mergeComboMultipliers.length - 1, Math.max(0, Math.floor(combo) - 1));
  return Math.round(baseCoins * balanceConfig.economy.mergeComboMultipliers[comboIndex]);
}

export function totalUpgradeCost() {
  return Object.values(balanceConfig.economy.upgradeCosts)
    .flat()
    .reduce((sum, value) => sum + value, 0);
}

function orderTiers(targetOrders: number) {
  return Array.from({ length: targetOrders }, (_, index) => orderTierForIndex(index));
}

function rewardZoneMultiplier(scene: SceneDefinition) {
  return scene.modifier.type === "reward-zone" ? scene.modifier.strength : 1;
}

function requiredMergeCountsForTier(targetTier: number) {
  const counts = new Map<number, number>();
  for (let producedTier = 4; producedTier <= targetTier; producedTier += 1) {
    counts.set(producedTier, 2 ** (targetTier - producedTier));
  }
  return counts;
}

function maximumPlannedMergeCoins(targetOrders: number) {
  const maximumCombo = balanceConfig.economy.mergeComboMultipliers.length;
  return orderTiers(targetOrders).reduce((total, targetTier) => {
    for (const [producedTier, count] of requiredMergeCountsForTier(targetTier)) {
      total += count * mergeCoinsForTier(producedTier, maximumCombo);
    }
    return total;
  }, 0);
}

function minimumRequiredMergeCoins(targetOrders: number) {
  const terminalOrders = orderTiers(targetOrders).filter((tier) => tier === 7).length;
  return terminalOrders * mergeCoinsForTier(7, 1);
}

function orderTotal(scene: SceneDefinition, route: MergeRoute, ledgerLevel: number) {
  const ledgerMultiplier = balanceConfig.economy.orderMultipliersByLedgerLevel[ledgerLevel] ?? 1;
  const multiplier = route.rewardMultiplier * ledgerMultiplier * rewardZoneMultiplier(scene);
  return orderTiers(scene.campaign.targetOrders)
    .reduce((sum, tier) => sum + orderCoinsForTier(tier, multiplier), 0);
}

export interface SceneIncomeCalculation {
  sceneId: string;
  campaignOrder: number;
  conservativeIncome: number;
  planningCeiling: number;
  expectedLow: number;
  expectedHigh: number;
}

export function calculateSceneIncome(scene: SceneDefinition, route: MergeRoute): SceneIncomeCalculation {
  const maximumLedgerLevel = balanceConfig.economy.orderMultipliersByLedgerLevel.length - 1;
  const minimumOrders = orderTotal(scene, route, 0);
  const maximumOrders = orderTotal(scene, route, maximumLedgerLevel);
  const minimumMergeCoins = minimumRequiredMergeCoins(scene.campaign.targetOrders);
  const maximumMergeCoins = maximumPlannedMergeCoins(scene.campaign.targetOrders);
  const firstCompletionCoins = scene.campaign.firstCompletionCoins;
  return {
    sceneId: scene.id,
    campaignOrder: scene.campaign.order,
    conservativeIncome: minimumOrders + minimumMergeCoins + firstCompletionCoins,
    planningCeiling: maximumOrders * 2 + maximumMergeCoins + firstCompletionCoins,
    expectedLow: minimumOrders * (1 + balanceConfig.economy.doubleOrderChanceByLedgerLevel[0]) + minimumMergeCoins + firstCompletionCoins,
    expectedHigh: maximumOrders * (1 + balanceConfig.economy.doubleOrderChanceByLedgerLevel[maximumLedgerLevel]) + maximumMergeCoins + firstCompletionCoins,
  };
}

export function calculateMainlineIncome(
  scenes: readonly SceneDefinition[],
  routes: readonly MergeRoute[],
  throughCampaignOrder = 9,
) {
  const calculations = scenes
    .filter((scene) => scene.campaign.kind === "mainline" && scene.campaign.order <= throughCampaignOrder)
    .sort((left, right) => left.campaign.order - right.campaign.order)
    .map((scene) => {
      const route = routes.find((candidate) => candidate.id === scene.recommendedRouteId);
      if (!route) throw new Error(`Missing recommended route for ${scene.id}`);
      return calculateSceneIncome(scene, route);
    });
  const sum = (key: keyof Pick<SceneIncomeCalculation, "conservativeIncome" | "planningCeiling" | "expectedLow" | "expectedHigh">) =>
    calculations.reduce((total, calculation) => total + calculation[key], 0);
  const maximumRerollCost = balanceConfig.economy.rerollCostsByLevel[0];
  const rerollBudget = calculations.length * 2 * maximumRerollCost;
  return {
    calculations,
    conservativeGross: sum("conservativeIncome"),
    planningCeiling: sum("planningCeiling"),
    expectedLow: sum("expectedLow"),
    expectedHigh: sum("expectedHigh"),
    rerollBudget,
    conservativeSpendable: sum("conservativeIncome") - rerollBudget,
    totalUpgradeCost: totalUpgradeCost(),
  };
}
