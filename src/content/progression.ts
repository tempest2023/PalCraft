import type { Profile, UpgradeId } from "../persistence/profile";
import type { SceneDefinition } from "./schemas";

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  eyebrow: string;
  description: string;
  maxLevel: number;
  baseCost: number;
}

export const upgrades: readonly UpgradeDefinition[] = [
  {
    id: "archive-desk",
    name: "双轨档案台",
    eyebrow: "ORDER CAPACITY",
    description: "同时接收两份订单，让棋盘上的不同阶位都有交付目标。",
    maxLevel: 1,
    baseCost: 80,
  },
  {
    id: "field-capacitor",
    name: "场域电容",
    eyebrow: "EQUIPMENT RECOVERY",
    description: "每级缩短磁吸与震荡技能的冷却时间。",
    maxLevel: 3,
    baseCost: 70,
  },
  {
    id: "trade-ledger",
    name: "协会账簿",
    eyebrow: "ORDER REWARD",
    description: "每级提高 10% 的订单调查金币收益。",
    maxLevel: 3,
    baseCost: 90,
  },
  {
    id: "signal-lens",
    name: "讯号棱镜",
    eyebrow: "REROLL COST",
    description: "每级降低下一只帕鲁的重抽费用。",
    maxLevel: 3,
    baseCost: 55,
  },
] as const;

export function upgradeCost(definition: UpgradeDefinition, currentLevel: number) {
  return Math.round(definition.baseCost * (1 + currentLevel * 0.85));
}

export function orderSlotCount(profile: Profile) {
  return profile.upgrades["archive-desk"] > 0 ? 2 : 1;
}

export function orderRewardMultiplier(profile: Profile) {
  return 1 + profile.upgrades["trade-ledger"] * 0.1;
}

export function rerollCost(profile: Profile) {
  return Math.max(5, 15 - profile.upgrades["signal-lens"] * 3);
}

export function magnetCooldownTicks(profile: Profile) {
  return Math.max(360, 720 - profile.upgrades["field-capacitor"] * 90);
}

export function shakeCooldownTicks(profile: Profile) {
  return Math.max(540, 900 - profile.upgrades["field-capacitor"] * 90);
}

export function researchRank(profile: Profile) {
  return 1 + profile.routesCompleted.length * 2 + Object.values(profile.upgrades).reduce((sum, level) => sum + level, 0);
}

export interface SceneUnlockProgress {
  unlocked: boolean;
  completedRoutes: number;
  missingRoutes: number;
  missingTiers: number;
}

export function sceneUnlockProgress(
  scene: SceneDefinition,
  profile: Pick<Profile, "bestTier" | "routesCompleted">,
  validRouteIds?: ReadonlySet<string>,
): SceneUnlockProgress {
  const completedRoutes = new Set(
    validRouteIds
      ? profile.routesCompleted.filter((routeId) => validRouteIds.has(routeId))
      : profile.routesCompleted,
  ).size;
  const missingRoutes = Math.max(0, scene.unlock.minCompletedRoutes - completedRoutes);
  const missingTiers = Math.max(0, scene.unlock.minBestTier - profile.bestTier);
  return {
    unlocked: missingRoutes === 0 && missingTiers === 0,
    completedRoutes,
    missingRoutes,
    missingTiers,
  };
}

export function sceneUnlockLabel(scene: SceneDefinition, progress: SceneUnlockProgress) {
  if (progress.unlocked) return "已开放";
  const requirements: string[] = [];
  if (progress.missingRoutes > 0) requirements.push(`再完成 ${progress.missingRoutes} 条路线`);
  if (progress.missingTiers > 0) requirements.push(`最高达到 T${scene.unlock.minBestTier}`);
  return requirements.join(" · ");
}
