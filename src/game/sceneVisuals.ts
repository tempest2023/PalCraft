import * as THREE from "three";
import type { SceneDefinition, SceneVisualLayer } from "../content/schemas";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";

type ScenePointAdapter = (x: number, y: number) => THREE.Vector3;

function hashSceneId(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededUnit(seed: number) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x1_0000_0000;
  };
}

function geometryFor(layer: SceneVisualLayer) {
  if (layer.kind === "bar") return new THREE.PlaneGeometry(1, 1);
  if (layer.kind === "diamond") return new THREE.CircleGeometry(1, 4);
  return new THREE.CircleGeometry(1, 18);
}

export function buildSceneVisuals(
  scene: SceneDefinition,
  toScene: ScenePointAdapter,
  worldHeight = WORLD_HEIGHT,
) {
  const group = new THREE.Group();
  group.name = `scene-visuals:${scene.id}`;
  const random = seededUnit(hashSceneId(scene.id));

  scene.visualLayers.forEach((layer, layerIndex) => {
    const color = scene.palette[layer.colorRole];
    const geometry = geometryFor(layer);
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: layer.opacity,
      depthWrite: false,
    });
    const instances = new THREE.InstancedMesh(geometry, material, layer.count);
    instances.name = `scene-layer:${layerIndex}:${layer.kind}`;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (let index = 0; index < layer.count; index += 1) {
      const size = layer.size[0] + (layer.size[1] - layer.size[0]) * random();
      const normalizedX = layer.region.x[0] + (layer.region.x[1] - layer.region.x[0]) * random();
      const normalizedY = layer.region.y[0] + (layer.region.y[1] - layer.region.y[0]) * random();
      position.copy(toScene(normalizedX * WORLD_WIDTH, normalizedY * worldHeight));
      position.z = -3.4 + layerIndex * 0.08;
      quaternion.setFromAxisAngle(zAxis, layer.rotation + (random() - 0.5) * 0.6);
      if (layer.kind === "bar") scale.set(size * 2.8, Math.max(3, size * 0.12), 1);
      else scale.set(size, size, 1);
      matrix.compose(position, quaternion, scale);
      instances.setMatrixAt(index, matrix);
    }
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingBox();
    instances.computeBoundingSphere();
    group.add(instances);
  });

  return group;
}
