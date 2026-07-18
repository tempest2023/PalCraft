import type { Profile, UpgradeId } from "../persistence/profile";
import type { SceneDefinition } from "./schemas";
import { z } from "zod";
import { balanceConfig } from "./balanceConfig";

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
  {
    id: "magnet-coil",
    name: "磁吸线圈",
    eyebrow: "MAGNET RANGE",
    description: "每级扩大同类磁吸的检测范围，满级覆盖整个合成场。",
    maxLevel: 3,
    baseCost: 65,
  },
  {
    id: "shake-amplifier",
    name: "震荡增幅器",
    eyebrow: "SHAKE FORCE",
    description: "每级提高震荡技能随机施加的最小与最大外力。",
    maxLevel: 3,
    baseCost: 65,
  },
] as const;

const SkillDefinitionSchema = z.object({
  id: z.enum(["magnet", "shake", "reroll"]),
  displayName: z.string().min(1),
  upgradeId: z.enum(["field-capacitor", "signal-lens"]),
  maxUpgradeLevel: z.number().int().nonnegative(),
  cooldown: z.object({
    baseTicks: z.number().int().positive(),
    minimumTicks: z.number().int().nonnegative(),
    reductionPerLevel: z.number().int().nonnegative(),
  }).optional(),
  cost: z.object({
    baseCoins: z.number().int().nonnegative(),
    minimumCoins: z.number().int().nonnegative(),
    reductionPerLevel: z.number().int().nonnegative(),
  }).optional(),
}).refine((skill) => skill.cooldown || skill.cost, { message: "A skill needs a cooldown, a cost, or both" });

const SkillCatalogSchema = z.array(SkillDefinitionSchema).length(3).superRefine((skills, context) => {
  if (new Set(skills.map((skill) => skill.id)).size !== skills.length) {
    context.addIssue({ code: "custom", message: "Skill IDs must be unique" });
  }
});

export const skillDefinitions = SkillCatalogSchema.parse([
  {
    id: "magnet",
    displayName: "同类磁吸",
    upgradeId: "field-capacitor",
    maxUpgradeLevel: 3,
    cooldown: { baseTicks: 720, minimumTicks: 360, reductionPerLevel: 90 },
  },
  {
    id: "shake",
    displayName: "场地震荡",
    upgradeId: "field-capacitor",
    maxUpgradeLevel: 3,
    cooldown: { baseTicks: 900, minimumTicks: 540, reductionPerLevel: 90 },
  },
  {
    id: "reroll",
    displayName: "讯号重抽",
    upgradeId: "signal-lens",
    maxUpgradeLevel: 3,
    cost: { baseCoins: 15, minimumCoins: 5, reductionPerLevel: 3 },
  },
]);

function skillDefinition(id: (typeof skillDefinitions)[number]["id"]) {
  const definition = skillDefinitions.find((skill) => skill.id === id);
  if (!definition) throw new Error(`Missing skill definition: ${id}`);
  return definition;
}

export function upgradeCost(definition: UpgradeDefinition, currentLevel: number) {
  return Math.round(definition.baseCost * (1 + currentLevel * balanceConfig.economy.upgradeCostGrowthPerLevel));
}

export function orderSlotCount(profile: Profile) {
  return profile.upgrades["archive-desk"] > 0 ? 2 : 1;
}

export function orderRewardMultiplier(profile: Profile) {
  return 1 + profile.upgrades["trade-ledger"] * balanceConfig.economy.orderRewardPerLedgerLevel;
}

export function rerollCost(profile: Profile) {
  const definition = skillDefinition("reroll");
  const cost = definition.cost!;
  return Math.max(cost.minimumCoins, cost.baseCoins - profile.upgrades[definition.upgradeId] * cost.reductionPerLevel);
}

export function magnetCooldownTicks(profile: Profile) {
  const definition = skillDefinition("magnet");
  const cooldown = definition.cooldown!;
  return Math.max(cooldown.minimumTicks, cooldown.baseTicks - profile.upgrades[definition.upgradeId] * cooldown.reductionPerLevel);
}

export function shakeCooldownTicks(profile: Profile) {
  const definition = skillDefinition("shake");
  const cooldown = definition.cooldown!;
  return Math.max(cooldown.minimumTicks, cooldown.baseTicks - profile.upgrades[definition.upgradeId] * cooldown.reductionPerLevel);
}

export function magnetDetectionRange(profile: Profile) {
  return [82, 160, 360, 1400][profile.upgrades["magnet-coil"]] ?? 82;
}

export function shakeForceRange(profile: Profile) {
  return [
    { min: 0.012, max: 0.024 },
    { min: 0.018, max: 0.034 },
    { min: 0.026, max: 0.048 },
    { min: 0.036, max: 0.066 },
  ][profile.upgrades["shake-amplifier"]] ?? { min: 0.012, max: 0.024 };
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
