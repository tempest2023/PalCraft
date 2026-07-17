import * as THREE from "three";
import type { TextureAtlasEntry } from "../content/assetSchemas";
import { applyTextureAtlasUv } from "../content/textureAtlas";

export type PalVisualMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

interface PalVisualResource {
  geometry: THREE.PlaneGeometry;
  material: THREE.MeshBasicMaterial;
  available: PalVisualMesh[];
  active: Set<PalVisualMesh>;
}

interface AcquirePalVisualOptions {
  key: string;
  size: number;
  texture: THREE.Texture;
  atlasEntry?: TextureAtlasEntry;
}

export class PalVisualPool {
  private readonly resources = new Map<string, PalVisualResource>();

  acquire({ key, size, texture, atlasEntry }: AcquirePalVisualOptions) {
    let resource = this.resources.get(key);
    if (!resource) {
      const geometry = new THREE.PlaneGeometry(size, size);
      if (atlasEntry) applyTextureAtlasUv(geometry, atlasEntry);
      resource = {
        geometry,
        material: new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
        available: [],
        active: new Set(),
      };
      this.resources.set(key, resource);
    }

    const mesh = resource.available.pop() ?? new THREE.Mesh(resource.geometry, resource.material);
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    mesh.visible = true;
    resource.active.add(mesh);
    return mesh;
  }

  release(key: string, mesh: PalVisualMesh) {
    const resource = this.resources.get(key);
    if (!resource || !resource.active.delete(mesh)) return false;
    mesh.removeFromParent();
    mesh.visible = false;
    resource.available.push(mesh);
    return true;
  }

  update(key: string, texture: THREE.Texture, atlasEntry?: TextureAtlasEntry) {
    const resource = this.resources.get(key);
    if (!resource) return false;
    if (atlasEntry) applyTextureAtlasUv(resource.geometry, atlasEntry);
    resource.material.map = texture;
    resource.material.needsUpdate = true;
    return true;
  }

  dispose() {
    let meshes = 0;
    for (const resource of this.resources.values()) {
      meshes += resource.active.size + resource.available.length;
      for (const mesh of resource.active) mesh.removeFromParent();
      resource.geometry.dispose();
      resource.material.dispose();
      resource.active.clear();
      resource.available.length = 0;
    }
    const resources = this.resources.size;
    this.resources.clear();
    return { resources, meshes };
  }
}
