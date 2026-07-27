import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { grasslandScene } from "../content/gameContent";
import { disposeSceneGraphResources, disposeTextureResources } from "./renderResources";
import { buildSceneVisuals } from "./sceneVisuals";

describe("Three.js resource ownership", () => {
  it("disposes each shared texture only once", () => {
    const first = new THREE.Texture();
    const second = new THREE.Texture();
    const firstDispose = vi.spyOn(first, "dispose");
    const secondDispose = vi.spyOn(second, "dispose");

    expect(disposeTextureResources([first, first, null, second])).toBe(2);
    expect(firstDispose).toHaveBeenCalledTimes(1);
    expect(secondDispose).toHaveBeenCalledTimes(1);
  });

  it("disposes shared and 3D scene resources exactly once", () => {
    const group = buildSceneVisuals(grasslandScene, (x, y) => new THREE.Vector3(x, y, 0));
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => materials.add(material));
    });
    const geometrySpies = [...geometries].map((geometry) => vi.spyOn(geometry, "dispose"));
    const materialSpies = [...materials].map((material) => vi.spyOn(material, "dispose"));

    expect(disposeSceneGraphResources(group)).toEqual({
      geometries: geometries.size,
      materials: materials.size,
    });
    for (const spy of [...geometrySpies, ...materialSpies]) expect(spy).toHaveBeenCalledTimes(1);
  });
});
