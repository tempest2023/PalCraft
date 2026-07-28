import { describe, expect, it } from "vitest";
import { dragonRoute, grasslandScene, routes, worldTreeScene } from "./gameContent";
import { compileSceneAuthoring, getLayoutVariant, getSensorZone, selectLayoutVariant, zoneContainsPoint } from "./sceneCompiler";
import { sceneLayouts } from "./sceneLayouts";

describe("scene compiler", () => {
  it("resolves explicit and tagged route policies into runtime IDs", () => {
    expect(grasslandScene.approvedRouteIds).toEqual([dragonRoute.id]);
    expect(worldTreeScene.approvedRouteIds).toEqual(["world-tree-route"]);
  });

  it("selects layout variants deterministically and restores by ID", () => {
    expect(selectLayoutVariant(grasslandScene, 42).id).toBe(selectLayoutVariant(grasslandScene, 42).id);
    expect(getLayoutVariant(grasslandScene, "meadow-stones").displayName).toBe("溪石草甸");
    expect(getLayoutVariant(grasslandScene, "missing").id).toBe(grasslandScene.defaultLayoutVariantId);
  });

  it("keeps every playable layout free of internal blockers", () => {
    for (const variants of Object.values(sceneLayouts)) {
      for (const variant of variants) {
        expect(variant.staticBodies, variant.id).toEqual([]);
      }
    }
  });

  it("tests rotated rectangles and circles with one geometry helper", () => {
    const delivery = getSensorZone(sceneLayouts["verdant-basin"][0], "delivery");
    const modifier = getSensorZone(sceneLayouts["ember-crater"][0], "modifier");
    expect(zoneContainsPoint(delivery, 360, 76)).toBe(true);
    expect(zoneContainsPoint(delivery, 20, 76)).toBe(true);
    expect(zoneContainsPoint(delivery, 360, 158)).toBe(true);
    expect(zoneContainsPoint(delivery, 360, 159)).toBe(false);
    expect(zoneContainsPoint(modifier, 360, 620)).toBe(true);
    expect(zoneContainsPoint(modifier, 510, 620)).toBe(false);
  });

  it("rejects scene authoring with no resolvable route", () => {
    expect(() => compileSceneAuthoring({
      id: "invalid-scene",
      displayName: "无效场地",
      subtitle: "测试",
      description: "测试",
      biomeTags: ["test"],
      unlock: { minCompletedRoutes: 0, minBestTier: 1 },
      palette: { sky: "#000000", ground: "#111111", boundary: "#222222", accent: "#333333" },
      visualLayers: [{ kind: "disc", count: 1, size: [1, 2], region: { x: [0, 1], y: [0, 1] }, colorRole: "accent", opacity: 0.2, rotation: 0 }],
      layoutVariants: sceneLayouts["verdant-basin"],
      defaultLayoutVariantId: "meadow-open",
      campaign: { kind: "mainline", order: 1, sphereAsset: "basic", targetOrders: 15, firstCompletionCoins: 100, repeatCompletionCoins: 30, story: "测试故事", victoryStory: "测试胜利故事", available: true },
      routePolicy: { mode: "explicit", routeIds: ["missing-route"], requiredRouteTags: [], excludedRouteIds: [], recommendedRouteId: dragonRoute.id },
      modifier: { type: "surface-friction", zoneId: "meadow-main", label: "测试", strength: 1, alternateDirection: false },
    }, routes)).toThrow(/missing route/);
  });
});
