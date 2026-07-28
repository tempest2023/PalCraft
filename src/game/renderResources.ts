import * as THREE from "three";

export function disposeTextureResources(textures: Iterable<THREE.Texture | null | undefined>) {
  const uniqueTextures = new Set([...textures].filter((texture): texture is THREE.Texture => Boolean(texture)));
  for (const texture of uniqueTextures) texture.dispose();
  return uniqueTextures.size;
}

export function disposeSceneGraphResources(root: THREE.Object3D) {
  root.userData.resourcesDisposed = true;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of objectMaterials) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  return { geometries: geometries.size, materials: materials.size };
}
