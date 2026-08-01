import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { grasslandScene, mainlineScenes, oceanScene } from "../content/gameContent";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import {
  arrangeDecorationCluster,
  DECORATION_MAX_DEPTH,
  DECORATION_ROOT_Z,
  fitDecorationModelDepth,
  fitDecorationRootIntoZone,
  sceneDecorationZone,
} from "./sceneDecorationAssets";
import { buildSceneVisuals, updateSceneVisuals } from "./sceneVisuals";

function decorationClusters(group: THREE.Group) {
  return group.children.filter((child): child is THREE.Group => child instanceof THREE.Group && child.name.startsWith("decor:cluster:"));
}

function concreteModels(group: THREE.Group) {
  const models: THREE.Group[] = [];
  group.traverse((child) => {
    if (child instanceof THREE.Group && child.name.startsWith("decor:model:")) models.push(child);
  });
  return models;
}

describe("scene visuals", () => {
  it("builds deterministic model placements inside exactly two bottom clusters", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const first = buildSceneVisuals(grasslandScene, toScene);
    const second = buildSceneVisuals(grasslandScene, toScene);
    const describe = (group: THREE.Group) => concreteModels(group).map((model) => ({
      name: model.name,
      assetUrl: model.userData.assetUrl as string,
      cluster: model.userData.cluster as string,
      slot: model.userData.slot as string,
      worldPoint: model.userData.worldPoint as { x: number; y: number },
    }));

    expect(decorationClusters(first).map((cluster) => cluster.name)).toEqual(["decor:cluster:left", "decor:cluster:right"]);
    expect(describe(first)).toEqual(describe(second));
    expect(concreteModels(first)).toHaveLength(10);
    expect(first.children.some((child) => child.name.startsWith("decor:model:"))).toBe(false);
  });

  it("keeps every authored solid origin inside a side safe area with its base anchored to the lower half", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    for (const worldHeight of [WORLD_HEIGHT, 1_600]) {
      for (const scene of mainlineScenes) {
        const group = buildSceneVisuals(scene, toScene, worldHeight);
        expect(decorationClusters(group), scene.id).toHaveLength(2);
        for (const model of concreteModels(group)) {
          const side = model.userData.cluster as "left" | "right";
          const point = model.userData.worldPoint as { x: number; y: number };
          const zone = sceneDecorationZone(side, worldHeight);
          expect(point.x, `${scene.id}:${model.name}:x`).toBeGreaterThanOrEqual(zone.minX);
          expect(point.x, `${scene.id}:${model.name}:x`).toBeLessThanOrEqual(zone.maxX);
          expect(point.y, `${scene.id}:${model.name}:y`).toBeGreaterThanOrEqual(zone.minY);
          expect(point.y, `${scene.id}:${model.name}:y`).toBeLessThanOrEqual(zone.maxY);
          expect(model.userData.bottomRatio, `${scene.id}:${model.name}:bottom-ratio`).toBeGreaterThanOrEqual(0.05);
          expect(model.userData.bottomRatio, `${scene.id}:${model.name}:bottom-ratio`).toBeLessThanOrEqual(0.5);
          expect(point.x > 235 && point.x < 485, `${scene.id}:${model.name}:center`).toBe(false);
        }
      }
    }
  });

  it("allows complete decoration bounds to extend above the lower-half anchor limit", () => {
    const worldHeight = 1_120;
    const toScene = (x: number, y: number) => new THREE.Vector3(x - WORLD_WIDTH / 2, worldHeight / 2 - y, 0);
    const cluster = new THREE.Group();
    const root = new THREE.Group();
    root.name = "decor:model:tall-tree";
    root.userData.assetState = "ready";
    root.userData.layoutId = "tall-tree";
    root.add(new THREE.Mesh(new THREE.BoxGeometry(72, 600, 2), new THREE.MeshBasicMaterial()));
    root.children[0].position.y = 300;
    cluster.add(root);

    const [box] = arrangeDecorationCluster(cluster, "left", "tall-scene", toScene, worldHeight);
    const zone = sceneDecorationZone("left", worldHeight);
    const zoneFirst = toScene(zone.minX, zone.maxY);
    const zoneSecond = toScene(zone.maxX, zone.minY);
    const visibleTop = Math.max(zoneFirst.y, zoneSecond.y);

    expect(box.max.y).toBeGreaterThan(0);
    expect(box.max.y).toBeLessThanOrEqual(visibleTop + 0.001);
    expect(root.position.y).toBeLessThanOrEqual(0);
  });

  it("separates complete loaded Box3 bounds while keeping deliberate composite props together", () => {
    const worldHeight = 1_120;
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const cluster = new THREE.Group();
    const addRoot = (name: string, width: number, height: number, layoutId = name) => {
      const root = new THREE.Group();
      root.name = `decor:model:${name}`;
      root.userData.assetState = "ready";
      root.userData.layoutId = layoutId;
      root.position.set(145, 900, 0);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 2), new THREE.MeshBasicMaterial());
      mesh.position.y = height / 2;
      root.add(mesh);
      cluster.add(root);
      return root;
    };
    addRoot("tree", 112, 176);
    addRoot("crystal", 78, 96);
    addRoot("stone", 64, 48);
    addRoot("arch-left", 32, 118, "arch");
    const archRight = addRoot("arch-right", 32, 118, "arch");
    archRight.position.x += 44;

    const boxes = arrangeDecorationCluster(cluster, "left", "test-scene", toScene, worldHeight);
    expect(boxes).toHaveLength(4);
    const zone = sceneDecorationZone("left", worldHeight);
    for (const box of boxes) {
      expect(box.min.x).toBeGreaterThanOrEqual(zone.minX - 0.001);
      expect(box.max.x).toBeLessThanOrEqual(zone.maxX + 0.001);
      expect(box.min.y).toBeGreaterThanOrEqual(zone.minY - 0.001);
      expect(box.max.y).toBeLessThanOrEqual(zone.maxY + 0.001);
    }
    for (let first = 0; first < boxes.length; first += 1) {
      for (let second = first + 1; second < boxes.length; second += 1) {
        const expanded = boxes[first].clone().expandByVector(new THREE.Vector3(8.9, 8.9, 0));
        expect(expanded.intersectsBox(boxes[second]), `${first}:${second}`).toBe(false);
      }
    }
  });

  it("uniformly shrinks and translates a complete Box3 into its assigned visible side zone", () => {
    const worldHeight = 1_600;
    const toScene = (x: number, y: number) => new THREE.Vector3(x - WORLD_WIDTH / 2, worldHeight / 2 - y, 0);
    for (const side of ["left", "right"] as const) {
      const root = new THREE.Group();
      root.position.copy(toScene(side === "left" ? 100 : 620, worldHeight - 110));
      root.add(new THREE.Mesh(new THREE.BoxGeometry(480, 520, 60), new THREE.MeshBasicMaterial()));
      fitDecorationRootIntoZone(root, side, toScene, worldHeight);

      const box = new THREE.Box3().setFromObject(root);
      const zone = sceneDecorationZone(side, worldHeight);
      const zoneBottomLeft = toScene(zone.minX, zone.maxY);
      const zoneTopRight = toScene(zone.maxX, zone.minY);
      expect(box.min.x).toBeGreaterThanOrEqual(zoneBottomLeft.x - 0.001);
      expect(box.max.x).toBeLessThanOrEqual(zoneTopRight.x + 0.001);
      expect(box.min.y).toBeGreaterThanOrEqual(zoneBottomLeft.y - 0.001);
      expect(box.max.y).toBeLessThanOrEqual(zoneTopRight.y + 0.001);
      expect(root.scale.x).toBe(root.scale.y);
      expect(root.scale.y).toBe(root.scale.z);
    }
  });

  it("compresses camera depth so the complete model stays between the ground and gameplay layers", () => {
    const depthContainer = new THREE.Group();
    const model = new THREE.Group();
    model.rotation.set(Math.PI / 3, Math.PI / 5, 0);
    model.add(new THREE.Mesh(new THREE.BoxGeometry(120, 180, 700), new THREE.MeshBasicMaterial()));
    depthContainer.add(model);
    const box = fitDecorationModelDepth(depthContainer);

    expect(box.getSize(new THREE.Vector3()).z).toBeCloseTo(DECORATION_MAX_DEPTH);
    expect(box.getCenter(new THREE.Vector3()).z).toBeCloseTo(0);
    expect(DECORATION_ROOT_Z + box.min.z).toBeGreaterThan(-4);
    expect(DECORATION_ROOT_Z + box.max.z).toBeLessThan(-1);
    expect(depthContainer.scale.x).toBe(1);
    expect(depthContainer.scale.y).toBe(1);
    expect(depthContainer.scale.z).toBeLessThan(1);
  });

  it("uses GLB models and gives every biome a distinct concrete identity", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const signatures = new Set<string>();
    for (const scene of mainlineScenes) {
      const group = buildSceneVisuals(scene, toScene);
      const models = concreteModels(group);
      expect(group.getObjectByName("ambient-pattern"), scene.id).toBeUndefined();
      expect(models.length, scene.id).toBeGreaterThanOrEqual(6);
      signatures.add([...new Set(models.map((model) => model.userData.modelType as string))].sort().join("|"));
      for (const model of models) {
        expect(model.userData.assetUrl, `${scene.id}:${model.name}`).toMatch(/^\/assets\/scenes\/.+\.glb$/);
        expect(model.userData.label, `${scene.id}:${model.name}`).toBeTruthy();
      }
    }
    expect(signatures.size).toBe(mainlineScenes.length);
  });

  it("places four real grass tufts, four wildflowers and two stones on Wind Island", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const models = concreteModels(buildSceneVisuals(grasslandScene, toScene));
    const grass = models.filter((model) => model.name === "decor:model:broad-grass");
    const flowers = models.filter((model) => model.name.startsWith("decor:model:wildflower-"));
    const stones = models.filter((model) => model.name === "decor:model:meadow-stone");

    expect(grass).toHaveLength(4);
    expect(flowers).toHaveLength(4);
    expect(stones).toHaveLength(2);
    expect(new Set(models.map((model) => model.userData.cluster))).toEqual(new Set(["left", "right"]));
    expect(new Set(flowers.map((model) => model.userData.assetUrl as string)).size).toBeGreaterThanOrEqual(3);
  });

  it("animates water, glow and root motion while respecting reduced motion", () => {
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
