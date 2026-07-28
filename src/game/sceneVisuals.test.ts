import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { grasslandScene, mainlineScenes, oceanScene } from "../content/gameContent";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { buildSceneVisuals, updateSceneVisuals } from "./sceneVisuals";

function concreteModels(group: THREE.Group) {
  return group.children.filter((child): child is THREE.Group => child instanceof THREE.Group && child.name.startsWith("decor:model:"));
}

const edgeDecorationZone = 180;

describe("scene visuals", () => {
  it("builds deterministic model placements for a scene", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const first = buildSceneVisuals(grasslandScene, toScene);
    const second = buildSceneVisuals(grasslandScene, toScene);
    const describe = (group: THREE.Group) => concreteModels(group).map((model) => ({
      name: model.name,
      assetUrl: model.userData.assetUrl as string,
      position: model.position.toArray(),
      rotation: model.rotation.toArray(),
    }));

    expect(describe(first)).toEqual(describe(second));
    expect(concreteModels(first)).toHaveLength(10);
  });

  it("uses GLB models instead of generic shape layers as the biome decoration", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    for (const scene of mainlineScenes) {
      const group = buildSceneVisuals(scene, toScene);
      const models = concreteModels(group);
      expect(group.getObjectByName("ambient-pattern"), scene.id).toBeUndefined();
      expect(models.length, scene.id).toBeGreaterThanOrEqual(6);
      for (const model of models) {
        expect(model.userData.assetUrl, `${scene.id}:${model.name}`).toMatch(/^\/assets\/scenes\/.+\.glb$/);
      }
    }
  });

  it("gives every mainline biome its own model identity at the arena edges", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const themes = mainlineScenes.map((scene) => buildSceneVisuals(scene, toScene).userData.theme as string);
    const modelSignatures = new Set<string>();
    expect(new Set(themes).size).toBe(mainlineScenes.length);

    for (const scene of mainlineScenes) {
      const models = concreteModels(buildSceneVisuals(scene, toScene));
      const modelTypes = new Set(models.map((model) => model.userData.modelType as string));
      modelSignatures.add([...modelTypes].sort().join("|"));
      for (const model of models) {
        expect(model.position.x <= edgeDecorationZone || model.position.x >= WORLD_WIDTH - edgeDecorationZone, `${scene.id}:${model.name}`).toBe(true);
      }
    }
    expect(modelSignatures.size).toBe(mainlineScenes.length);
  });

  it("places real grass and wildflower assets on both sides and in the lower corners of the first map", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const models = concreteModels(buildSceneVisuals(grasslandScene, toScene));
    const grass = models.filter((model) => model.name === "decor:model:grass-clump");
    const flowers = models.filter((model) => model.name.startsWith("decor:model:wildflower-"));

    expect(grass).toHaveLength(6);
    expect(flowers).toHaveLength(4);
    expect(models.some((model) => model.position.x < edgeDecorationZone)).toBe(true);
    expect(models.some((model) => model.position.x > WORLD_WIDTH - edgeDecorationZone)).toBe(true);
    expect(models.filter((model) => model.position.y > WORLD_HEIGHT - 160).length).toBeGreaterThanOrEqual(2);
    expect(new Set(flowers.map((model) => model.userData.assetUrl as string)).size).toBeGreaterThanOrEqual(3);
  });

  it("animates water ripples and pal shadows while respecting reduced motion", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const group = buildSceneVisuals(oceanScene, toScene);
    const ripple = group.getObjectByName("decor:water-ripple") as THREE.Mesh;
    const swimmer = group.getObjectByName("decor:pal-shadow-swimmer") as THREE.Group;
    const initialRippleScale = ripple.scale.x;
    const initialSwimmerX = swimmer.position.x;

    updateSceneVisuals(group, 2.4, false);
    expect(ripple.scale.x).not.toBe(initialRippleScale);
    expect(swimmer.position.x).not.toBe(initialSwimmerX);

    const frozenX = swimmer.position.x;
    updateSceneVisuals(group, 7.2, true);
    expect(swimmer.position.x).toBe(frozenX);
  });
});
