import { describe, expect, it } from "vitest";
import { scenes, worldTreeScene } from "./gameContent";
import { sceneUnlockLabel, sceneUnlockProgress } from "./progression";
import { defaultProfile } from "../persistence/profile";

function unlockedSceneNames(profile = structuredClone(defaultProfile)) {
  const validRouteIds = new Set(["dragon-ascent", "skyward-flight", "ocean-current", "ancient-echo", "stormborne-evolution", "wild-tide-symbiosis"]);
  return scenes
    .filter((scene) => sceneUnlockProgress(scene, profile, validRouteIds).unlocked)
    .map((scene) => scene.displayName);
}

describe("scene progression", () => {
  it("starts in grassland and opens the ocean after reaching tier three", () => {
    const profile = structuredClone(defaultProfile);
    expect(unlockedSceneNames(profile)).toEqual(["风起草原"]);

    profile.bestTier = 3;
    expect(unlockedSceneNames(profile)).toEqual(["风起草原", "远洋潮庭"]);
  });

  it("uses unique completed routes and tier milestones to open biomes", () => {
    const profile = structuredClone(defaultProfile);
    profile.bestTier = 4;
    profile.routesCompleted = ["dragon-ascent", "dragon-ascent", "removed-route"];
    expect(unlockedSceneNames(profile)).toEqual(["风起草原", "远洋潮庭", "赤沙遗迹", "霜封雪山"]);

    profile.bestTier = 7;
    profile.routesCompleted = [
      "dragon-ascent",
      "skyward-flight",
      "ocean-current",
      "ancient-echo",
      "stormborne-evolution",
    ];
    expect(unlockedSceneNames(profile)).toEqual(scenes.map((scene) => scene.displayName));
  });

  it("explains every unmet world-tree requirement", () => {
    const progress = sceneUnlockProgress(worldTreeScene, defaultProfile);
    expect(progress).toMatchObject({ unlocked: false, missingRoutes: 5, missingTiers: 6 });
    expect(sceneUnlockLabel(worldTreeScene, progress)).toBe("再完成 5 条路线 · 最高达到 T7");
  });
});
