import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { grasslandScene, mainlineScenes, oceanScene, scenes } from "../content/gameContent";
import { buildSceneVisuals, updateSceneVisuals } from "./sceneVisuals";

describe("scene visuals", () => {
  it("builds deterministic decorative layers from content data", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const first = buildSceneVisuals(grasslandScene, toScene);
    const second = buildSceneVisuals(grasslandScene, toScene);
    const expectedCount = grasslandScene.visualLayers.reduce((sum, layer) => sum + layer.count, 0);

    const firstPattern = first.getObjectByName("ambient-pattern") as THREE.Group;
    const secondPattern = second.getObjectByName("ambient-pattern") as THREE.Group;
    expect(firstPattern.children).toHaveLength(grasslandScene.visualLayers.length);
    expect(secondPattern.children).toHaveLength(grasslandScene.visualLayers.length);
    expect(firstPattern.children.every((child) => child instanceof THREE.InstancedMesh)).toBe(true);
    expect(firstPattern.children.reduce((sum, child) => sum + (child as THREE.InstancedMesh).count, 0)).toBe(expectedCount);

    const matrices = (group: THREE.Group) => group.children.flatMap((child) => {
      const mesh = child as THREE.InstancedMesh;
      return Array.from({ length: mesh.count }, (_, index) => {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(index, matrix);
        return matrix.toArray();
      });
    });
    expect(matrices(firstPattern)).toEqual(matrices(secondPattern));
  });

  it("uses one instanced draw unit per visual layer in every biome", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const representedKinds = new Set<string>();
    for (const scene of scenes) {
      const group = buildSceneVisuals(scene, toScene);
      const pattern = group.getObjectByName("ambient-pattern") as THREE.Group;
      expect(pattern.children).toHaveLength(scene.visualLayers.length);
      scene.visualLayers.forEach((layer, index) => {
        representedKinds.add(layer.kind);
        const mesh = pattern.children[index];
        expect(mesh).toBeInstanceOf(THREE.InstancedMesh);
        expect((mesh as THREE.InstancedMesh).count).toBe(layer.count);
      });
    }
    expect(representedKinds).toEqual(new Set(["disc", "bar", "diamond"]));
  });

  it("gives every mainline biome its own 3D ecological identity", () => {
    const toScene = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const themes = mainlineScenes.map((scene) => buildSceneVisuals(scene, toScene).userData.theme as string);
    expect(new Set(themes).size).toBe(mainlineScenes.length);

    for (const scene of mainlineScenes) {
      const group = buildSceneVisuals(scene, toScene);
      const volumetricMeshes: THREE.Mesh[] = [];
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh) return;
        if (["PlaneGeometry", "CircleGeometry", "RingGeometry"].includes(object.geometry.type)) return;
        volumetricMeshes.push(object);
      });
      expect(volumetricMeshes.length, scene.id).toBeGreaterThan(0);
    }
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
