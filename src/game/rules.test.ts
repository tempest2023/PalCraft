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
  magnetDetectionRange,
  MAGNET_DURATION_TICKS,
  launcherCooldownTicks,
  orderRewardMultiplier,
  rerollCost,
  updraftCooldownTicks,
  updraftDurationTicks,
  updraftForceMultiplier,
  upgradeEffectDescription,
  upgradeCost,
  upgrades,
  skillDefinitions,
} from "../content/progression";
import { buildOrderTierPlan, canMergeOnContact, chooseSpawnTier, formatCompactCoins, getNextTier, isDoubleOrderRoll, launchSpeedForDistance, launcherSafetyForce, mergeCoinReward, orderReward, orderTierForIndex, palPhysicsMass, spawnWeightsForHighestTier, tierRarityLabel, xorshift32 } from "./rules";
import { defaultProfile, migrateProfile, recordTutorialEvent, tutorialComplete } from "../persistence/profile";
import { migrateRunSave, RunSaveSchema } from "../persistence/runSave";

describe("PalCraft content", () => {
  it("keeps route tiers continuous and ends with the grassland boss", () => {
    expect(dragonRoute.tiers.map((tier) => tier.tier)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(dragonRoute.tiers[dragonRoute.tiers.length - 1]?.palId).toBe("mammorest");
  });

  it("links the grassland scene to an approved route", () => {
    expect(grasslandScene.approvedRouteIds).toContain(dragonRoute.id);
    expect(dragonRoute.sceneTags.some((tag) => grasslandScene.biomeTags.includes(tag))).toBe(true);
  });

  it("ships every planned biome as validated scene content", () => {
    expect(scenes.filter((scene) => scene.campaign.kind === "mainline").map((scene) => scene.displayName)).toEqual([
      "风起之岛",
      "翠竹溪谷",
      "潮风群岛",
      "黑曜焦土",
      "砂岩台地",
      "白银雪山",
      "樱花岛",
      "天坠之地",
      "天阳乡",
      "世界树",
    ]);
    expect(new Set(scenes.map((scene) => scene.modifier.type))).toEqual(new Set([
      "surface-friction",
      "flow-zone",
      "impulse-zone",
      "reward-zone",
    ]));
  });

  it("keeps every map on one continuous seven-tier route", () => {
    for (const route of routes) {
      expect(route.tiers.map((tier) => tier.tier)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    }
    expect(routes[8].tiers[routes[8].tiers.length - 1]?.displayName).toBe("空涡龙");
    expect(routes[9].tiers[routes[9].tiers.length - 1]?.displayName).toBe("杰诺多兰");
    expect(routes[6].tiers[routes[6].tiers.length - 1]?.displayName).toBe("辉月伊");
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

  it("updates the launch pool as higher tiers are discovered", () => {
    expect(spawnWeightsForHighestTier(1)).toEqual([80, 20]);
    expect(spawnWeightsForHighestTier(4)).toEqual([60, 39, 1]);
    expect(spawnWeightsForHighestTier(5)).toEqual([40, 30, 29, 1]);
    expect(spawnWeightsForHighestTier(6)).toEqual([20, 40, 30, 9, 1]);
    expect(spawnWeightsForHighestTier(7)).toEqual([10, 30, 35, 19, 5, 1]);
    expect(spawnWeightsForHighestTier(9)).toEqual([10, 30, 35, 19, 5, 1]);
    expect(chooseSpawnTier(dragonRoute.tiers, 0).tier).toBe(1);
    expect(chooseSpawnTier(dragonRoute.tiers, 0.8).tier).toBe(2);
    expect(chooseSpawnTier(dragonRoute.tiers, 0.999, 4).tier).toBe(3);
  });

  it("launches strongly enough to traverse an unobstructed board", () => {
    expect(launchSpeedForDistance(0)).toBe(32);
    expect(launchSpeedForDistance(500)).toBe(60);
    expect(launchSpeedForDistance(900)).toBe(60);
    expect(launchSpeedForDistance(500, 1.2)).toBe(72);
  });

  it("formats large coin balances without overflowing the HUD", () => {
    expect(formatCompactCoins(999)).toBe("999");
    expect(formatCompactCoins(1_250)).toBe("1.25 K");
    expect(formatCompactCoins(1_500_000)).toBe("1.5 M");
    expect(formatCompactCoins(99_999_999)).toBe("99.99 M");
  });

  it("calculates a stable order reward", () => {
    expect(orderReward(dragonRoute.tiers[2], 1.25)).toBe(12);
  });

  it("randomizes T3-T5 orders without changing their totals or the T6-T7 ending", () => {
    const plans = Array.from({ length: 100 }, (_, seed) => {
      const random = xorshift32(seed + 1);
      return buildOrderTierPlan(18, () => random.next());
    });
    for (const plan of plans) {
      expect(plan.slice(0, 12).filter((tier) => tier === 3)).toHaveLength(5);
      expect(plan.slice(0, 12).filter((tier) => tier === 4)).toHaveLength(4);
      expect(plan.slice(0, 12).filter((tier) => tier === 5)).toHaveLength(3);
      expect(plan.slice(12)).toEqual([6, 6, 7, 7, 7, 7]);
      expect(plan.slice(1, 12).every((tier, index) => tier !== plan[index])).toBe(true);
    }
    expect(new Set(plans.map((plan) => plan.slice(0, 12).join(","))).size).toBeGreaterThan(20);
  });

  it("can reserve T3 for the tutorial opening order without changing the order mix", () => {
    const plans = Array.from({ length: 100 }, (_, seed) => {
      const random = xorshift32(seed + 1);
      return buildOrderTierPlan(15, () => random.next(), 3);
    });
    for (const plan of plans) {
      expect(plan[0]).toBe(3);
      expect(plan.slice(0, 12).filter((tier) => tier === 3)).toHaveLength(5);
      expect(plan.slice(0, 12).filter((tier) => tier === 4)).toHaveLength(4);
      expect(plan.slice(0, 12).filter((tier) => tier === 5)).toHaveLength(3);
      expect(plan.slice(1, 12).every((tier, index) => tier !== plan[index])).toBe(true);
    }
  });

  it("keeps double orders at a ten-percent boundary", () => {
    expect(isDoubleOrderRoll(0)).toBe(true);
    expect(isDoubleOrderRoll(0.099999)).toBe(true);
    expect(isDoubleOrderRoll(0.1)).toBe(false);
  });

  it("only awards merge coins for T6 and T7", () => {
    expect(mergeCoinReward(5, 8, 1)).toBe(0);
    expect(mergeCoinReward(6, 2, 0.25)).toBe(3);
    expect(mergeCoinReward(7, 3, 0.25)).toBe(5);
    expect([4, 5, 6, 7].map(tierRarityLabel)).toEqual(["稀有", "史诗", "传说", "神话"]);
  });

  it("always merges matching route tiers on contact when a next tier exists", () => {
    expect(canMergeOnContact(3, 3, true)).toBe(true);
    expect(canMergeOnContact(3, 4, true)).toBe(false);
    expect(canMergeOnContact(7, 7, false)).toBe(false);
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
    expect(parsed.entities[0].ageTicks).toBe(0);
    expect(parsed.orders).toEqual([
      { tier: 2, reward: 21, doubleReward: false, ageTicks: 0 },
      { tier: 1, reward: 8, doubleReward: false, ageTicks: 0 },
    ]);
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
    expect(migrated?.orders).toEqual([{ tier: 2, reward: 0, doubleReward: false, ageTicks: 0 }]);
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
      orders: [{ tier: 2, reward: 37, doubleReward: true }],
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
    expect(migrated?.orders[0].doubleReward).toBe(true);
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
    expect(migrated.schemaVersion).toBe(5);
    expect(migrated.coins).toBe(125);
    expect(migrated.totalCoinsEarned).toBe(125);
    expect(migrated.upgrades["launcher-cooler"]).toBe(0);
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
    expect(migrated.schemaVersion).toBe(5);
    expect(migrated.coins).toBe(222);
    expect(migrated.totalCoinsEarned).toBe(222);
    expect(migrated.settings.developerHud).toBe(false);
    expect(migrated.settings.showSpawnPool).toBe(false);
    expect(migrated.recentRouteIds).toEqual([]);
  });

  it("applies permanent upgrade effects through pure rule helpers", () => {
    const upgraded = {
      ...structuredClone(defaultProfile),
      upgrades: {
        "field-capacitor": 2,
        "trade-ledger": 3,
        "signal-lens": 2,
        "magnet-coil": 2,
        "shake-amplifier": 2,
        "launcher-cooler": 2,
      },
    };
    expect(orderRewardMultiplier(upgraded)).toBeCloseTo(1.3);
    expect(rerollCost(upgraded)).toBe(16);
    expect(magnetCooldownTicks(upgraded)).toBe(552);
    expect(MAGNET_DURATION_TICKS).toBe(90);
    expect(launcherCooldownTicks(upgraded)).toBe(38);
    expect(magnetDetectionRange(structuredClone(defaultProfile))).toBe(384);
    expect(updraftCooldownTicks(upgraded)).toBe(684);
    expect(updraftDurationTicks(upgraded)).toBe(132);
    expect(updraftForceMultiplier(upgraded)).toBe(1.2);
    expect(upgradeEffectDescription("magnet-coil", 5)).toBe("全场覆盖");
    expect(upgradeEffectDescription("shake-amplifier", 2)).toBe("气流 2.2 秒");
    expect(upgradeCost(upgrades[0], 0)).toBe(320);
    expect(skillDefinitions.map((skill) => skill.id)).toEqual(["magnet", "updraft", "reroll"]);
  });

  it("keeps gameplay mass independent from the much larger late-tier colliders", () => {
    expect(Array.from({ length: 7 }, (_, index) => palPhysicsMass(index + 1))).toEqual([4.5, 7, 10, 15, 21, 29, 38]);
    expect(palPhysicsMass(7)).toBeLessThan(palPhysicsMass(1) * 9);
    expect(palPhysicsMass(9)).toBe(56);
  });

  it("pushes every tier up and away from the launcher with mass-independent acceleration", () => {
    const light = launcherSafetyForce(360, 1036, 28, 4.5, 360, 1036, 2);
    const heavy = launcherSafetyForce(360, 1036, 162, 38, 360, 1036, 2);
    expect(light?.y).toBeLessThan(0);
    expect(heavy?.y).toBeLessThan(0);
    expect(Math.hypot(heavy!.x, heavy!.y) / 38).toBeCloseTo(Math.hypot(light!.x, light!.y) / 4.5);
    expect(launcherSafetyForce(360, 700, 28, 4.5, 360, 1036)).toBeNull();
  });

  it("progresses orders through the fixed T3-T7 schedule", () => {
    expect(Array.from({ length: 16 }, (_, index) => orderTierForIndex(index))).toEqual([
      3, 3, 3, 3, 3,
      4, 4, 4, 4,
      5, 5, 5,
      6, 6,
      7, 7,
    ]);
  });

  it("tracks tutorial objectives independently of completion order", () => {
    let profile = structuredClone(defaultProfile);
    profile = recordTutorialEvent(profile, "thrown");
    expect(tutorialComplete(profile)).toBe(false);
    profile = recordTutorialEvent(profile, "merged");
    expect(tutorialComplete(profile)).toBe(false);
    profile = recordTutorialEvent(profile, "usedSkill");
    expect(tutorialComplete(profile)).toBe(false);
    profile = recordTutorialEvent(profile, "delivered");
    expect(tutorialComplete(profile)).toBe(true);
  });
});
