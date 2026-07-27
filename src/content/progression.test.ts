import { describe, expect, it } from "vitest";
import { routes, scenes, worldTreeScene } from "./gameContent";
import { magnetDetectionRange, sceneUnlockLabel, sceneUnlockProgress } from "./progression";
import { defaultProfile } from "../persistence/profile";

function unlockedSceneNames(profile = structuredClone(defaultProfile)) {
  const validRouteIds = new Set(routes.map((route) => route.id));
  return scenes
    .filter((scene) => scene.campaign.kind === "mainline" && sceneUnlockProgress(scene, profile, validRouteIds).unlocked)
    .map((scene) => scene.displayName);
}

describe("scene progression", () => {
  it("gives the base magnet a useful range wider than a Cattiva sprite", () => {
    const cattiva = routes.flatMap((route) => route.tiers).find((tier) => tier.palId === "cattiva");
    expect(cattiva).toBeDefined();
    expect(magnetDetectionRange(defaultProfile)).toBeGreaterThan(cattiva!.renderDiameter);
  });

  it("increases the level-one magnet range and reaches the entire board at max level", () => {
    const base = structuredClone(defaultProfile);
    const levelOne = structuredClone(defaultProfile);
    const maxed = structuredClone(defaultProfile);
    levelOne.upgrades["magnet-coil"] = 1;
    maxed.upgrades["magnet-coil"] = 5;
    expect(magnetDetectionRange(base)).toBe(360);
    expect(magnetDetectionRange(levelOne)).toBe(520);
    expect(magnetDetectionRange(maxed)).toBeGreaterThan(Math.hypot(720, 1120));
  });

  it("starts on Wind Island and opens one mainline map per completion", () => {
    const profile = structuredClone(defaultProfile);
    expect(unlockedSceneNames(profile)).toEqual(["风起之岛"]);

    profile.routesCompleted = [routes[0].id];
    expect(unlockedSceneNames(profile)).toEqual(["风起之岛", "翠竹溪谷"]);
  });

  it("uses unique completed routes and tier milestones to open biomes", () => {
    const profile = structuredClone(defaultProfile);
    profile.routesCompleted = [routes[0].id, routes[0].id, "removed-route"];
    expect(unlockedSceneNames(profile)).toEqual(["风起之岛", "翠竹溪谷"]);

    profile.routesCompleted = routes.slice(0, 9).map((route) => route.id);
    expect(unlockedSceneNames(profile)).toEqual(scenes.filter((scene) => scene.campaign.kind === "mainline").map((scene) => scene.displayName));
  });

  it("explains every unmet world-tree requirement", () => {
    const progress = sceneUnlockProgress(worldTreeScene, defaultProfile);
    expect(progress).toMatchObject({ unlocked: false, missingRoutes: 9, missingTiers: 0 });
    expect(sceneUnlockLabel(worldTreeScene, progress)).toBe("再完成 9 条路线");
    expect(sceneUnlockLabel(worldTreeScene, { ...progress, missingTiers: 1 })).toBe("再完成 9 条路线 · 提升最高合成品质");
  });
});
