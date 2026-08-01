import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mainlineScenes } from "../content/gameContent";
import { inspectGlb } from "../content/modelInspector";
import { WORLD_WIDTH } from "./constants";
import {
  arrangeDecorationCluster,
  DECORATION_ROOT_Z,
  fitDecorationModelDepth,
  scaleDecorationRootToZone,
  sceneDecorationAssetUrls,
  sceneDecorationPlacements,
  sceneDecorationSlotPoint,
  sceneDecorationZone,
} from "./sceneDecorationAssets";

function materialNames(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.slice(20, 20 + jsonLength))) as { materials?: Array<{ name?: string }> };
  return (json.materials ?? []).map((material) => material.name ?? "");
}

function primitiveCount(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.slice(20, 20 + jsonLength))) as { meshes?: Array<{ primitives?: unknown[] }> };
  return (json.meshes ?? []).reduce((total, mesh) => total + (mesh.primitives?.length ?? 0), 0);
}

describe("scene decoration assets", () => {
  it("ships every selected CC0 model as a compact valid texture-free GLB", () => {
    let totalBytes = 0;
    for (const url of Object.values(sceneDecorationAssetUrls)) {
      const path = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      const bytes = new Uint8Array(readFileSync(path));
      const inspection = inspectGlb(bytes);
      totalBytes += inspection.byteLength;

      expect(inspection.gltfVersion, url).toBe("2.0");
      expect(inspection.triangleCount, url).toBeGreaterThan(0);
      expect(inspection.triangleCount, url).toBeLessThan(1_500);
      expect(inspection.materialCount, url).toBeGreaterThan(0);
      expect(inspection.textureCount, url).toBe(0);
    }
    expect(totalBytes).toBeLessThan(2_000_000);
  });

  it("assigns every mainline map to both clusters with explicit material colors", () => {
    const assetMaterials = new Map<string, string[]>();
    for (const url of Object.values(sceneDecorationAssetUrls)) {
      const path = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      assetMaterials.set(url, materialNames(new Uint8Array(readFileSync(path))));
    }

    for (const scene of mainlineScenes) {
      const placements = sceneDecorationPlacements(scene.id);
      expect(placements.length, scene.id).toBeGreaterThanOrEqual(6);
      expect(new Set(placements.map((placement) => placement.cluster)), scene.id).toEqual(new Set(["left", "right"]));
      expect(new Set(placements.map((placement) => placement.type)).size, scene.id).toBeGreaterThanOrEqual(3);
      for (const placement of placements) {
        const url = sceneDecorationAssetUrls[placement.asset];
        for (const materialName of assetMaterials.get(url) ?? []) {
          expect(materialName in placement.materials || "_defaultMat" in placement.materials, `${scene.id}:${placement.type}:${materialName}`).toBe(true);
        }
      }
    }
  });

  it("uses a different prop composition on the left and right of every map", () => {
    for (const scene of mainlineScenes) {
      const placements = sceneDecorationPlacements(scene.id);
      const signature = (cluster: "left" | "right") => placements
        .filter((placement) => placement.cluster === cluster)
        .map((placement) => `${placement.asset}:${placement.type}:${placement.slot}`)
        .sort();
      expect(signature("left"), scene.id).not.toEqual(signature("right"));
    }
  });

  it("lays out the complete bounds of every real GLB without unintended overlaps", async () => {
    const loader = new GLTFLoader();
    const sources = new Map<string, Promise<THREE.Group>>();
    const sourceFor = (asset: keyof typeof sceneDecorationAssetUrls) => {
      const url = sceneDecorationAssetUrls[asset];
      const cached = sources.get(url);
      if (cached) return cached;
      const path = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      const bytes = readFileSync(path);
      const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const source = loader.parseAsync(arrayBuffer, "").then((gltf) => gltf.scene);
      sources.set(url, source);
      return source;
    };

    for (const worldHeight of [1_120, 1_600]) {
      const toScene = (x: number, y: number) => new THREE.Vector3(x - WORLD_WIDTH / 2, worldHeight / 2 - y, 0);
      for (const scene of mainlineScenes) {
        const clusters = new Map<"left" | "right", THREE.Group>([["left", new THREE.Group()], ["right", new THREE.Group()]]);
        for (const [index, placement] of sceneDecorationPlacements(scene.id).entries()) {
          const layoutKey = placement.layoutId ?? `${index}:${placement.type}`;
          const point = sceneDecorationSlotPoint(placement.cluster, placement.slot, worldHeight, `${scene.id}:${placement.cluster}:${layoutKey}`);
          const offset = placement.offset ?? [0, 0];
          const root = new THREE.Group();
          root.name = `decor:model:${placement.type}`;
          root.userData.assetState = "ready";
          root.userData.layoutId = layoutKey;
          root.position.copy(toScene(point.x + offset[0], point.y + offset[1]));
          root.position.z = DECORATION_ROOT_Z;

          const model = (await sourceFor(placement.asset)).clone(true);
          model.rotation.set(placement.pitch ?? 0, placement.yaw ?? 0, placement.roll ?? 0);
          let box = new THREE.Box3().setFromObject(model);
          model.scale.setScalar(placement.targetHeight / Math.max(box.getSize(new THREE.Vector3()).y, 0.001));
          box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          model.position.set(-center.x, -box.min.y, -center.z);
          const depthContainer = new THREE.Group();
          depthContainer.add(model);
          fitDecorationModelDepth(depthContainer);
          root.add(depthContainer);
          scaleDecorationRootToZone(root, placement.cluster, toScene, worldHeight);
          clusters.get(placement.cluster)!.add(root);
        }

        for (const side of ["left", "right"] as const) {
          const boxes = arrangeDecorationCluster(clusters.get(side)!, side, scene.id, toScene, worldHeight);
          const zone = sceneDecorationZone(side, worldHeight);
          const zoneFirst = toScene(zone.minX, zone.maxY);
          const zoneSecond = toScene(zone.maxX, zone.minY);
          const minX = Math.min(zoneFirst.x, zoneSecond.x);
          const maxX = Math.max(zoneFirst.x, zoneSecond.x);
          const minY = Math.min(zoneFirst.y, zoneSecond.y);
          const maxY = Math.max(zoneFirst.y, zoneSecond.y);
          for (const box of boxes) {
            expect(box.min.x, `${worldHeight}:${scene.id}:${side}:minX`).toBeGreaterThanOrEqual(minX - 0.001);
            expect(box.max.x, `${worldHeight}:${scene.id}:${side}:maxX`).toBeLessThanOrEqual(maxX + 0.001);
            expect(box.min.y, `${worldHeight}:${scene.id}:${side}:minY`).toBeGreaterThanOrEqual(minY - 0.001);
            expect(box.max.y, `${worldHeight}:${scene.id}:${side}:maxY`).toBeLessThanOrEqual(maxY + 0.001);
          }
          for (let first = 0; first < boxes.length; first += 1) {
            for (let second = first + 1; second < boxes.length; second += 1) {
              const expanded = boxes[first].clone().expandByVector(new THREE.Vector3(8.9, 8.9, 0));
              expect(expanded.intersectsBox(boxes[second]), `${worldHeight}:${scene.id}:${side}:${first}:${second}`).toBe(false);
            }
          }
        }
      }
    }
  });

  it("keeps every map below the solid geometry and draw-call budgets", () => {
    const metrics = new Map<string, { triangles: number; primitives: number }>();
    for (const url of Object.values(sceneDecorationAssetUrls)) {
      const path = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      const bytes = new Uint8Array(readFileSync(path));
      metrics.set(url, { triangles: inspectGlb(bytes).triangleCount, primitives: primitiveCount(bytes) });
    }

    for (const scene of mainlineScenes) {
      let triangles = 0;
      let drawCalls = 0;
      for (const placement of sceneDecorationPlacements(scene.id)) {
        const asset = metrics.get(sceneDecorationAssetUrls[placement.asset])!;
        triangles += asset.triangles;
        drawCalls += asset.primitives;
      }
      expect(triangles, scene.id).toBeLessThan(25_000);
      expect(drawCalls, scene.id).toBeLessThanOrEqual(20);
    }
  });

  it("does not expose the retired ambiguous assets", () => {
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("flowerYellow");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("grassLarge");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("coralBranch");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("ruinRing");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("ruinObelisk");
    expect(Object.keys(sceneDecorationAssetUrls)).not.toContain("worldTree");
  });
});
