import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { grasslandScene, scenes } from "../content/gameContent";
import { buildSceneVisuals } from "./sceneVisuals";

describe("scene visuals", () => {
  it("builds deterministic decorative layers from content data", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const first = buildSceneVisuals(grasslandScene, toScene);
    const second = buildSceneVisuals(grasslandScene, toScene);
    const expectedCount = grasslandScene.visualLayers.reduce((sum, layer) => sum + layer.count, 0);

    expect(first.children).toHaveLength(grasslandScene.visualLayers.length);
    expect(second.children).toHaveLength(grasslandScene.visualLayers.length);
    expect(first.children.every((child) => child instanceof THREE.InstancedMesh)).toBe(true);
    expect(first.children.reduce((sum, child) => sum + (child as THREE.InstancedMesh).count, 0)).toBe(expectedCount);

    const matrices = (group: THREE.Group) => group.children.flatMap((child) => {
      const mesh = child as THREE.InstancedMesh;
      return Array.from({ length: mesh.count }, (_, index) => {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(index, matrix);
        return matrix.toArray();
      });
    });
    expect(matrices(first)).toEqual(matrices(second));
  });

  it("uses one instanced draw unit per visual layer in every biome", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const representedKinds = new Set<string>();
    for (const scene of scenes) {
      const group = buildSceneVisuals(scene, toScene);
      expect(group.children).toHaveLength(scene.visualLayers.length);
      scene.visualLayers.forEach((layer, index) => {
        representedKinds.add(layer.kind);
        const mesh = group.children[index];
        expect(mesh).toBeInstanceOf(THREE.InstancedMesh);
        expect((mesh as THREE.InstancedMesh).count).toBe(layer.count);
      });
    }
    expect(representedKinds).toEqual(new Set(["disc", "bar", "diamond"]));
  });
});
