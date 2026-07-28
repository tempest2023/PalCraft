import { defaultProfile, type Profile, type UpgradeId } from "../persistence/profile";
import type { SceneDefinition } from "./schemas";
import { z } from "zod";
import { balanceConfig } from "./balanceConfig";
import { translate, type Language } from "../i18n";

export const MAGNET_DURATION_TICKS = 90;

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  eyebrow: string;
  description: string;
  maxLevel: number;
  costs: readonly number[];
  unlockAfterSceneId?: "wind-island" | "bamboo-valley";
}

export const upgrades: readonly UpgradeDefinition[] = [
  {
    id: "field-capacitor",
    name: "场域电容",
    eyebrow: "EQUIPMENT RECOVERY",
    description: "每级缩短磁吸与升空气流的冷却时间。",
    maxLevel: 5,
    costs: balanceConfig.economy.upgradeCosts["field-capacitor"],
    unlockAfterSceneId: "wind-island",
  },
  {
    id: "trade-ledger",
    name: "协会账簿",
    eyebrow: "ORDER REWARD",
    description: "每级提高订单金币收益与双倍订单出现概率。",
    maxLevel: 5,
    costs: balanceConfig.economy.upgradeCosts["trade-ledger"],
  },
  {
    id: "signal-lens",
    name: "讯号棱镜",
    eyebrow: "REROLL COST",
    description: "每级降低下一只帕鲁的重抽费用。",
    maxLevel: 5,
    costs: balanceConfig.economy.upgradeCosts["signal-lens"],
  },
  {
    id: "magnet-coil",
    name: "磁吸线圈",
    eyebrow: "MAGNET RANGE",
    description: "每级扩大同类磁吸的检测范围，满级覆盖整个合成场。",
    maxLevel: 5,
    costs: balanceConfig.economy.upgradeCosts["magnet-coil"],
    unlockAfterSceneId: "bamboo-valley",
  },
  {
    id: "shake-amplifier",
    name: "风场增压器",
    eyebrow: "UPDRAFT POWER",
    description: "每级延长升空气流持续时间并提高向上推力。",
    maxLevel: 5,
    costs: balanceConfig.economy.upgradeCosts["shake-amplifier"],
    unlockAfterSceneId: "wind-island",
  },
  {
    id: "launcher-cooler",
    name: "发射台冷却器",
    eyebrow: "LAUNCH RECOVERY",
    description: "每级缩短投射冷却，满级只需 0.25 秒。",
    maxLevel: 5,
    costs: balanceConfig.economy.upgradeCosts["launcher-cooler"],
  },
] as const;

const SkillDefinitionSchema = z.object({
  id: z.enum(["magnet", "updraft", "reroll"]),
  displayName: z.string().min(1),
  upgradeId: z.enum(["field-capacitor", "signal-lens"]),
  maxUpgradeLevel: z.number().int().nonnegative(),
  unlockAfterSceneId: z.enum(["wind-island", "bamboo-valley"]).optional(),
  cooldownTicks: z.array(z.number().int().positive()).length(6).optional(),
});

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
    unlockAfterSceneId: "bamboo-valley",
    cooldownTicks: [900, 810, 720, 630, 540, 450],
  },
  {
    id: "updraft",
    displayName: "升空气流",
    upgradeId: "field-capacitor",
    maxUpgradeLevel: 5,
    unlockAfterSceneId: "wind-island",
    cooldownTicks: [1200, 1080, 960, 840, 720, 600],
  },
  {
    id: "reroll",
    displayName: "讯号重抽",
    upgradeId: "signal-lens",
    maxUpgradeLevel: 5,
  },
]);

function skillDefinition(id: (typeof skillDefinitions)[number]["id"]) {
  const definition = skillDefinitions.find((skill) => skill.id === id);
  if (!definition) throw new Error(`Missing skill definition: ${id}`);
  return definition;
}

export function upgradeCost(definition: UpgradeDefinition, currentLevel: number) {
  if (currentLevel >= definition.maxLevel) return 0;
  return definition.costs[currentLevel] ?? 0;
}

export function orderRewardMultiplier(profile: Profile) {
  return balanceConfig.economy.orderMultipliersByLedgerLevel[profile.upgrades["trade-ledger"]] ?? 1;
}

export function doubleOrderChance(profile: Profile) {
  return balanceConfig.economy.doubleOrderChanceByLedgerLevel[profile.upgrades["trade-ledger"]]
    ?? balanceConfig.economy.doubleOrderChanceByLedgerLevel[0];
}

export function rerollCost(profile: Profile) {
  return balanceConfig.economy.rerollCostsByLevel[profile.upgrades["signal-lens"]]
    ?? balanceConfig.economy.rerollCostsByLevel[0];
}

export function magnetCooldownTicks(profile: Profile) {
  const definition = skillDefinition("magnet");
  return definition.cooldownTicks?.[profile.upgrades[definition.upgradeId]] ?? 900;
}

export function updraftCooldownTicks(profile: Profile) {
  const definition = skillDefinition("updraft");
  return definition.cooldownTicks?.[profile.upgrades[definition.upgradeId]] ?? 1200;
}

export function magnetDetectionRange(profile: Profile) {
  return [360, 520, 700, 900, 1150, 1400][profile.upgrades["magnet-coil"]] ?? 360;
}

export function updraftDurationTicks(profile: Profile) {
  return [96, 111, 126, 141, 162, 180][profile.upgrades["shake-amplifier"]] ?? 96;
}

export function updraftForceMultiplier(profile: Profile) {
  return [1, 1.1, 1.2, 1.3, 1.42, 1.55][profile.upgrades["shake-amplifier"]] ?? 1;
}

export function launcherCooldownTicks(profile: Profile) {
  return [60, 51, 42, 33, 24, 15][profile.upgrades["launcher-cooler"]] ?? 60;
}

export type SkillId = (typeof skillDefinitions)[number]["id"];

export function isSkillUnlocked(skillId: SkillId, profile: Pick<Profile, "completedSceneIds">) {
  const sceneId = skillDefinition(skillId).unlockAfterSceneId;
  return !sceneId || profile.completedSceneIds.includes(sceneId);
}

export function isUpgradeUnlocked(definition: UpgradeDefinition, profile: Pick<Profile, "completedSceneIds">) {
  return !definition.unlockAfterSceneId || profile.completedSceneIds.includes(definition.unlockAfterSceneId);
}

export function unlockSceneName(sceneId: NonNullable<UpgradeDefinition["unlockAfterSceneId"]>, language: Language = "zh-CN") {
  return translate(language, sceneId === "wind-island" ? "风起之岛" : "翠竹溪谷");
}

export function upgradeUnlockDescription(definition: UpgradeDefinition, language: Language = "zh-CN") {
  return definition.unlockAfterSceneId
    ? translate(language, "通关 {scene} 后解锁", { scene: unlockSceneName(definition.unlockAfterSceneId, language) })
    : "";
}

export function skillsUnlockedByScene(sceneId: string) {
  return skillDefinitions.filter((definition) => definition.unlockAfterSceneId === sceneId);
}

function profileAtLevel(upgradeId: UpgradeId, level: number): Profile {
  return {
    ...structuredClone(defaultProfile),
    upgrades: { ...defaultProfile.upgrades, [upgradeId]: level },
  };
}

export function upgradeEffectDescription(upgradeId: UpgradeId, level: number, language: Language = "zh-CN") {
  const profile = profileAtLevel(upgradeId, level);
  switch (upgradeId) {
    case "field-capacitor":
      return translate(language, "磁吸 {magnet} 秒 · 气流 {updraft} 秒", { magnet: magnetCooldownTicks(profile) / 60, updraft: updraftCooldownTicks(profile) / 60 });
    case "trade-ledger":
      return translate(language, "订单金币 +{percent}% · 双倍 {chance}%", {
        percent: Math.round((orderRewardMultiplier(profile) - 1) * 100),
        chance: Math.round(doubleOrderChance(profile) * 100),
      });
    case "signal-lens":
      return translate(language, "重抽消耗 {cost} 金币", { cost: rerollCost(profile) });
    case "magnet-coil":
      return level === 0
        ? translate(language, "基础范围 360")
        : level >= 5
          ? translate(language, "全场覆盖")
          : translate(language, "范围 {range}", { range: [360, 520, 700, 900, 1150][level] ?? 360 });
    case "shake-amplifier":
      return translate(language, "气流 {seconds} 秒", { seconds: [1.6, 1.85, 2.1, 2.35, 2.7, 3.0][level] ?? 1.6 });
    case "launcher-cooler":
      return translate(language, "发射冷却 {seconds} 秒", { seconds: (launcherCooldownTicks(profile) / 60).toFixed(1) });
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
