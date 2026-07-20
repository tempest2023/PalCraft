import { defaultProfile, type Profile, type UpgradeId } from "../persistence/profile";
import type { SceneDefinition } from "./schemas";
import { z } from "zod";
import { balanceConfig } from "./balanceConfig";

export const MAGNET_DURATION_TICKS = 90;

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
    id: "field-capacitor",
    name: "场域电容",
    eyebrow: "EQUIPMENT RECOVERY",
    description: "每级缩短磁吸与升空气流的冷却时间。",
    maxLevel: 5,
    baseCost: 320,
  },
  {
    id: "trade-ledger",
    name: "协会账簿",
    eyebrow: "ORDER REWARD",
    description: "每级提高 10% 的订单调查金币收益。",
    maxLevel: 5,
    baseCost: 360,
  },
  {
    id: "signal-lens",
    name: "讯号棱镜",
    eyebrow: "REROLL COST",
    description: "每级降低下一只帕鲁的重抽费用。",
    maxLevel: 5,
    baseCost: 260,
  },
  {
    id: "magnet-coil",
    name: "磁吸线圈",
    eyebrow: "MAGNET RANGE",
    description: "每级扩大同类磁吸的检测范围，满级覆盖整个合成场。",
    maxLevel: 5,
    baseCost: 300,
  },
  {
    id: "shake-amplifier",
    name: "风场增压器",
    eyebrow: "UPDRAFT POWER",
    description: "每级延长升空气流持续时间并提高向上推力。",
    maxLevel: 5,
    baseCost: 300,
  },
  {
    id: "launcher-cooler",
    name: "发射台冷却器",
    eyebrow: "LAUNCH RECOVERY",
    description: "每级缩短投射冷却，满级只需 0.1 秒。",
    maxLevel: 5,
    baseCost: 340,
  },
] as const;

const SkillDefinitionSchema = z.object({
  id: z.enum(["magnet", "updraft", "reroll"]),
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
    maxUpgradeLevel: 5,
    cooldown: { baseTicks: 720, minimumTicks: 300, reductionPerLevel: 84 },
  },
  {
    id: "updraft",
    displayName: "升空气流",
    upgradeId: "field-capacitor",
    maxUpgradeLevel: 5,
    cooldown: { baseTicks: 900, minimumTicks: 360, reductionPerLevel: 108 },
  },
  {
    id: "reroll",
    displayName: "讯号重抽",
    upgradeId: "signal-lens",
    maxUpgradeLevel: 5,
    cost: { baseCoins: 24, minimumCoins: 4, reductionPerLevel: 4 },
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

export function updraftCooldownTicks(profile: Profile) {
  const definition = skillDefinition("updraft");
  const cooldown = definition.cooldown!;
  return Math.max(cooldown.minimumTicks, cooldown.baseTicks - profile.upgrades[definition.upgradeId] * cooldown.reductionPerLevel);
}

export function magnetDetectionRange(profile: Profile) {
  return [384, 640, 880, 1080, 1240, 1400][profile.upgrades["magnet-coil"]] ?? 384;
}

export function updraftDurationTicks(profile: Profile) {
  return [108, 120, 132, 144, 162, 180][profile.upgrades["shake-amplifier"]] ?? 108;
}

export function updraftForceMultiplier(profile: Profile) {
  return [1, 1.1, 1.2, 1.32, 1.46, 1.6][profile.upgrades["shake-amplifier"]] ?? 1;
}

export function launcherCooldownTicks(profile: Profile) {
  return [60, 49, 38, 28, 17, 6][profile.upgrades["launcher-cooler"]] ?? 60;
}

function profileAtLevel(upgradeId: UpgradeId, level: number): Profile {
  return {
    ...structuredClone(defaultProfile),
    upgrades: { ...defaultProfile.upgrades, [upgradeId]: level },
  };
}

export function upgradeEffectDescription(upgradeId: UpgradeId, level: number) {
  const profile = profileAtLevel(upgradeId, level);
  switch (upgradeId) {
    case "field-capacitor":
      return `磁吸 ${magnetCooldownTicks(profile) / 60} 秒 · 气流 ${updraftCooldownTicks(profile) / 60} 秒`;
    case "trade-ledger":
      return `订单金币 +${Math.round((orderRewardMultiplier(profile) - 1) * 100)}%`;
    case "signal-lens":
      return `重抽消耗 ${rerollCost(profile)} 金币`;
    case "magnet-coil":
      return ["基础范围 384", "范围 640", "范围 880", "范围 1080", "范围 1240", "全场覆盖"][level] ?? "基础范围 384";
    case "shake-amplifier":
      return ["气流 1.8 秒", "气流 2.0 秒", "气流 2.2 秒", "气流 2.4 秒", "气流 2.7 秒", "气流 3.0 秒"][level] ?? "气流 1.8 秒";
    case "launcher-cooler":
      return `发射冷却 ${(launcherCooldownTicks(profile) / 60).toFixed(1)} 秒`;
  }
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

export function sceneUnlockLabel(_scene: SceneDefinition, progress: SceneUnlockProgress) {
  if (progress.unlocked) return "已开放";
  const requirements: string[] = [];
  if (progress.missingRoutes > 0) requirements.push(`再完成 ${progress.missingRoutes} 条路线`);
  if (progress.missingTiers > 0) requirements.push("提升最高合成品质");
  return requirements.join(" · ");
}
