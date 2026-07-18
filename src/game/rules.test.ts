import { describe, expect, it } from "vitest";
import {
  compatibleRoutes,
  dragonRoute,
  gameContent,
  grasslandScene,
  routes,
  scenes,
} from "../content/gameContent";
import {
  magnetCooldownTicks,
  orderRewardMultiplier,
  orderSlotCount,
  rerollCost,
  upgradeCost,
  upgrades,
  skillDefinitions,
} from "../content/progression";
import { chooseSpawnTier, getNextTier, isMergeContactEligible, orderReward, xorshift32 } from "./rules";
import { balanceConfig } from "../content/balanceConfig";
import { defaultProfile, migrateProfile, recordTutorialEvent, tutorialComplete } from "../persistence/profile";
import { migrateRunSave, RunSaveSchema } from "../persistence/runSave";

describe("PalCraft content", () => {
  it("keeps route tiers continuous and ends with Jetragon", () => {
    expect(dragonRoute.tiers.map((tier) => tier.tier)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(dragonRoute.tiers[dragonRoute.tiers.length - 1]?.palId).toBe("jetragon");
  });

  it("links the grassland scene to an approved route", () => {
    expect(grasslandScene.approvedRouteIds).toContain(dragonRoute.id);
    expect(dragonRoute.sceneTags.some((tag) => grasslandScene.biomeTags.includes(tag))).toBe(true);
  });

  it("ships every planned biome as validated scene content", () => {
    expect(scenes.map((scene) => scene.displayName)).toEqual([
      "风起草原",
      "远洋潮庭",
      "赤沙遗迹",
      "霜封雪山",
      "灼热火山",
      "天坠之地",
      "天阳岛",
      "世界树",
    ]);
    expect(new Set(scenes.map((scene) => scene.modifier.type))).toEqual(new Set([
      "surface-friction",
      "flow-zone",
      "impulse-zone",
      "reward-zone",
    ]));
  });

  it("keeps every route continuous and ending at Jetragon", () => {
    for (const route of routes) {
      expect(route.tiers.map((tier) => tier.tier)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(route.tiers[route.tiers.length - 1].displayName).toBe("空涡龙");
    }
  });

  it("resolves every scene route reference and recommended route", () => {
    for (const scene of scenes) {
      const compatible = compatibleRoutes(scene);
      expect(compatible.length).toBe(scene.approvedRouteIds.length);
      expect(scene.approvedRouteIds).toContain(scene.recommendedRouteId);
    }
  });
});

describe("game rules", () => {
  it("resolves the next merge tier in O(1)-friendly content order", () => {
    expect(getNextTier(dragonRoute.tiers, 1)?.displayName).toBe("捣蛋猫");
    expect(getNextTier(dragonRoute.tiers, 7)).toBeUndefined();
  });

  it("uses the configured spawn weights", () => {
    expect(chooseSpawnTier(dragonRoute.tiers, 0).tier).toBe(1);
    expect(chooseSpawnTier(dragonRoute.tiers, 0.7).tier).toBe(2);
    expect(chooseSpawnTier(dragonRoute.tiers, 0.99).tier).toBe(3);
  });

  it("calculates a stable order reward", () => {
    expect(orderReward(dragonRoute.tiers[2], 1.25)).toBe(48);
  });

  it("requires a gentle collision or sustained contact before merging", () => {
    const rules = balanceConfig.mergeRules;
    expect(isMergeContactEligible(4, 0, rules.maxImmediateRelativeSpeed, rules.sustainedContactTicks)).toBe(true);
    expect(isMergeContactEligible(18, rules.sustainedContactTicks - 1, rules.maxImmediateRelativeSpeed, rules.sustainedContactTicks)).toBe(false);
    expect(isMergeContactEligible(18, rules.sustainedContactTicks, rules.maxImmediateRelativeSpeed, rules.sustainedContactTicks)).toBe(true);
  });

  it("replays the same random sequence from the same seed", () => {
    const first = xorshift32(42);
    const second = xorshift32(42);
    expect([first.next(), first.next(), first.next()]).toEqual([
      second.next(),
      second.next(),
      second.next(),
    ]);
  });

  it("validates the minimal run state needed to rebuild Matter bodies", () => {
    const parsed = RunSaveSchema.parse({
      schemaVersion: 5,
      contentVersion: gameContent.version,
      sceneId: "verdant-basin",
      layoutVariantId: "meadow-open",
      routeId: "dragon-ascent",
      rngState: 42,
      tick: 120,
      nextTier: 1,
      orders: [{ tier: 2, reward: 21 }, { tier: 1, reward: 8 }],
      highestTier: 3,
      magnetCooldownTicks: 100,
      shakeCooldownTicks: 200,
      entities: [{
        tier: 2,
        x: 360,
        y: 480,
        velocityX: 1,
        velocityY: -2,
        angle: 0.2,
        angularVelocity: 0.01,
      }],
      updatedAt: 1,
    });
    expect(parsed.entities[0].tier).toBe(2);
    expect(parsed.orders).toEqual([{ tier: 2, reward: 21 }, { tier: 1, reward: 8 }]);
  });

  it("migrates legacy run saves without losing physics state", () => {
    const migrated = migrateRunSave({
      schemaVersion: 1,
      contentVersion: gameContent.version,
      sceneId: "verdant-basin",
      routeId: "dragon-ascent",
      rngState: 42,
      tick: 120,
      nextTier: 1,
      orderTier: 2,
      highestTier: 3,
      entities: [{
        tier: 2,
        x: 360,
        y: 480,
        velocityX: 1,
        velocityY: -2,
        angle: 0.2,
        angularVelocity: 0.01,
      }],
      updatedAt: 1,
    });
    expect(migrated?.schemaVersion).toBe(5);
    expect(migrated?.layoutVariantId).toBe("legacy-default");
    expect(migrated?.orders).toEqual([{ tier: 2, reward: 0 }]);
    expect(migrated?.entities[0].velocityY).toBe(-2);
  });

  it("preserves the reward fixed when an order was created", () => {
    const migrated = migrateRunSave({
      schemaVersion: 4,
      contentVersion: gameContent.version,
      sceneId: "verdant-basin",
      layoutVariantId: "meadow-open",
      routeId: "dragon-ascent",
      rngState: 42,
      tick: 120,
      nextTier: 1,
      orders: [{ tier: 2, reward: 37 }],
      highestTier: 2,
      magnetCooldownTicks: 0,
      shakeCooldownTicks: 0,
      entities: [{
        tier: 1,
        x: 360,
        y: 480,
        velocityX: 0,
        velocityY: 0,
        angle: 0,
        angularVelocity: 0,
      }],
      updatedAt: 1,
    });
    expect(migrated?.orders[0].reward).toBe(37);
    expect(migrated?.schemaVersion).toBe(5);
    expect(migrated?.entities[0].rewardMultiplier).toBe(1);
  });

  it("migrates v1 profiles into the permanent research model", () => {
    const migrated = migrateProfile({
      schemaVersion: 1,
      coins: 125,
      bestTier: 4,
      totalMerges: 12,
      routesCompleted: ["dragon-ascent"],
      routeBestTiers: { "dragon-ascent": 4 },
    });
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.coins).toBe(125);
    expect(migrated.upgrades["archive-desk"]).toBe(0);
    expect(migrated.settings.soundEnabled).toBe(true);
    expect(migrated.recentRouteIds).toEqual([]);
  });

  it("adds new optional settings to existing v2 profiles without losing progress", () => {
    const existingV2 = structuredClone(defaultProfile) as Record<string, unknown>;
    existingV2.schemaVersion = 2;
    delete existingV2.recentRouteIds;
    const settings = { ...(existingV2.settings as Record<string, unknown>) };
    delete settings.developerHud;
    existingV2.settings = settings;
    existingV2.coins = 222;
    const migrated = migrateProfile(existingV2);
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.coins).toBe(222);
    expect(migrated.settings.developerHud).toBe(false);
    expect(migrated.recentRouteIds).toEqual([]);
  });

  it("applies permanent upgrade effects through pure rule helpers", () => {
    const upgraded = {
      ...structuredClone(defaultProfile),
      upgrades: {
        "archive-desk": 1 as const,
        "field-capacitor": 2,
        "trade-ledger": 3,
        "signal-lens": 2,
        "magnet-coil": 2,
        "shake-amplifier": 2,
      },
    };
    expect(orderSlotCount(upgraded)).toBe(2);
    expect(orderRewardMultiplier(upgraded)).toBeCloseTo(1.3);
    expect(rerollCost(upgraded)).toBe(9);
    expect(magnetCooldownTicks(upgraded)).toBe(540);
    expect(upgradeCost(upgrades[0], 0)).toBe(80);
    expect(skillDefinitions.map((skill) => skill.id)).toEqual(["magnet", "shake", "reroll"]);
  });

  it("tracks tutorial objectives independently of completion order", () => {
    let profile = structuredClone(defaultProfile);
    profile = recordTutorialEvent(profile, "delivered");
    profile = recordTutorialEvent(profile, "thrown");
    profile = recordTutorialEvent(profile, "usedSkill");
    expect(tutorialComplete(profile)).toBe(false);
    profile = recordTutorialEvent(profile, "merged");
    expect(tutorialComplete(profile)).toBe(true);
  });
});
