import * as THREE from "three";
import type { TextureAtlasEntry } from "../content/assetSchemas";
import { applyTextureAtlasUv } from "../content/textureAtlas";

export type PalVisualMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

export const DEFAULT_PAL_OUTLINE_WIDTH = 0.5;
export const MAX_PAL_OUTLINE_WIDTH = 6;

export function normalizePalOutlineWidth(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_PAL_OUTLINE_WIDTH;
  return Math.max(0, Math.min(MAX_PAL_OUTLINE_WIDTH, value));
}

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

function textureTexelSize(texture: THREE.Texture) {
  const image = texture.image as { width?: number; height?: number } | undefined;
  return new THREE.Vector2(1 / Math.max(1, image?.width ?? 1), 1 / Math.max(1, image?.height ?? 1));
}

function createPalMaterial(texture: THREE.Texture, outlineWidth: number) {
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const texelSize = textureTexelSize(texture);
  const outlineWidthUniform = { value: outlineWidth };
  material.userData.palTexelSize = texelSize;
  material.userData.palOutlineWidth = outlineWidthUniform;
  material.customProgramCacheKey = () => "pal-portrait-outline-v2";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.palTexelSize = { value: texelSize };
    shader.uniforms.palOutlineWidth = outlineWidthUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec2 palTexelSize;\nuniform float palOutlineWidth;\n\nvoid main() {")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec4 palSource = texture2D(map, vMapUv);
          float palExpanded = palSource.a;
          float palOutlineDiagonal = palOutlineWidth * 0.70710678;
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2( palOutlineWidth,  0.0)).a);
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2(-palOutlineWidth,  0.0)).a);
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2( 0.0,  palOutlineWidth)).a);
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2( 0.0, -palOutlineWidth)).a);
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2( palOutlineDiagonal,  palOutlineDiagonal)).a);
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2(-palOutlineDiagonal,  palOutlineDiagonal)).a);
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2( palOutlineDiagonal, -palOutlineDiagonal)).a);
          palExpanded = max(palExpanded, texture2D(map, vMapUv + palTexelSize * vec2(-palOutlineDiagonal, -palOutlineDiagonal)).a);

          float palOutline = max(0.0, palExpanded - palSource.a);
          float palShadowSample = texture2D(map, vMapUv + palTexelSize * vec2(-2.0, 5.0)).a;
          float palShadow = max(0.0, palShadowSample - palExpanded) * 0.26;
          vec4 palLayer = vec4(0.10, 0.24, 0.17, palShadow);

          float outlineAlpha = palOutline * (1.0 - palLayer.a);
          float combinedAlpha = outlineAlpha + palLayer.a;
          palLayer.rgb = combinedAlpha > 0.0
            ? (vec3(1.0, 0.965, 0.84) * outlineAlpha + palLayer.rgb * palLayer.a) / combinedAlpha
            : vec3(0.0);
          palLayer.a = combinedAlpha;

          vec3 litSource = mix(palSource.rgb, vec3(1.0), 0.045 * smoothstep(0.25, 1.0, vMapUv.y));
          float sourceAlpha = palSource.a;
          float finalAlpha = sourceAlpha + palLayer.a * (1.0 - sourceAlpha);
          vec3 finalColor = finalAlpha > 0.0
            ? (litSource * sourceAlpha + palLayer.rgb * palLayer.a * (1.0 - sourceAlpha)) / finalAlpha
            : vec3(0.0);
          diffuseColor *= vec4(finalColor, finalAlpha);
        #endif`,
      );
  };
  return material;
}

export class PalVisualPool {
  private readonly resources = new Map<string, PalVisualResource>();
  private outlineWidth: number;

  constructor(outlineWidth = DEFAULT_PAL_OUTLINE_WIDTH) {
    this.outlineWidth = normalizePalOutlineWidth(outlineWidth);
  }

  acquire({ key, size, texture, atlasEntry }: AcquirePalVisualOptions) {
    let resource = this.resources.get(key);
    if (!resource) {
      const geometry = new THREE.PlaneGeometry(size, size);
      if (atlasEntry) applyTextureAtlasUv(geometry, atlasEntry);
      resource = {
        geometry,
        material: createPalMaterial(texture, this.outlineWidth),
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
    (resource.material.userData.palTexelSize as THREE.Vector2).copy(textureTexelSize(texture));
    resource.material.needsUpdate = true;
    return true;
  }

  setOutlineWidth(value: number) {
    this.outlineWidth = normalizePalOutlineWidth(value);
    for (const resource of this.resources.values()) {
      const uniform = resource.material.userData.palOutlineWidth as { value: number };
      uniform.value = this.outlineWidth;
    }
    return this.outlineWidth;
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
