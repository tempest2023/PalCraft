import * as THREE from "three";
import type { SceneDefinition } from "../content/schemas";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { mountSceneDecorationModels } from "./sceneDecorationAssets";

type ScenePointAdapter = (x: number, y: number) => THREE.Vector3;

interface SwayingObject {
  object: THREE.Object3D;
  baseRotation: number;
  phase: number;
  speed: number;
  strength: number;
}

interface FloatingObject {
  object: THREE.Object3D;
  origin: THREE.Vector3;
  phase: number;
  speed: number;
  distanceX: number;
  distanceY: number;
  spin: number;
}

interface PulsingObject {
  object: THREE.Object3D;
  material: THREE.MeshBasicMaterial;
  phase: number;
  speed: number;
  baseScale: number;
  opacity: number;
}

interface SwimmingShadow {
  object: THREE.Object3D;
  baseY: number;
  startX: number;
  distance: number;
  phase: number;
  speed: number;
}

interface GlowingObject {
  object: THREE.Object3D;
  phase: number;
  speed: number;
  strength: number;
}

interface SceneVisualRuntime {
  swaying: SwayingObject[];
  floating: FloatingObject[];
  pulsing: PulsingObject[];
  swimmers: SwimmingShadow[];
  glowing: GlowingObject[];
}

const runtimes = new WeakMap<THREE.Group, SceneVisualRuntime>();

const biomeThemes: Record<string, string> = {
  "wind-island": "wind-grassland",
  "bamboo-valley": "bamboo-monsoon",
  "tide-islands": "living-tide",
  "obsidian-wastes": "obsidian-eruption",
  "sandstone-plateau": "wind-carved-desert",
  "silver-snow": "silver-blizzard",
  "sakura-island": "sakura-bloom",
  "fallen-realm": "ancient-crystal-pulse",
  "sunshine-realm": "sunlit-sky-temple",
  "world-tree": "world-tree-canopy",
};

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

function basic(color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false });
}

function point(toScene: ScenePointAdapter, x: number, y: number, z: number) {
  const position = toScene(x, y);
  position.z = z;
  return position;
}

function addDriftingBambooLeaves(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
) {
  const geometry = new THREE.CircleGeometry(1, 5);
  const material = basic(0x6eaa48, 0.5);
  for (let index = 0; index < 6; index += 1) {
    const leaf = new THREE.Mesh(geometry, material);
    leaf.name = "decor:effect:bamboo-leaf";
    leaf.position.copy(point(toScene, 95 + random() * 530, 185 + random() * Math.max(100, worldHeight - 310), -2.7));
    leaf.scale.set(9 + random() * 6, 2.8 + random() * 1.5, 1);
    group.add(leaf);
    runtime.floating.push({ object: leaf, origin: leaf.position.clone(), phase: random() * 6, speed: 0.55 + random() * 0.5, distanceX: 25 + random() * 32, distanceY: 7 + random() * 12, spin: 0.7 });
  }
}

function addTideEffects(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  accent: THREE.ColorRepresentation,
) {
  for (let index = 0; index < 4; index += 1) {
    const material = basic(accent, 0.24);
    const ripple = new THREE.Mesh(new THREE.RingGeometry(10, 13, 36), material);
    ripple.name = "decor:water-ripple";
    ripple.position.copy(point(toScene, 100 + random() * 520, 200 + random() * Math.max(120, worldHeight - 360), -2.72));
    ripple.scale.y = 0.48;
    group.add(ripple);
    runtime.pulsing.push({ object: ripple, material, phase: random() * 6, speed: 0.52 + random() * 0.35, baseScale: 0.8 + random() * 0.7, opacity: 0.26 });
  }
  for (let index = 0; index < 2; index += 1) {
    const swimmer = new THREE.Group();
    swimmer.name = "decor:pal-shadow-swimmer";
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), basic(0x173f52, 0.14));
    body.scale.set(30 + index * 7, 12 + index * 3, 2);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(8, 18, 5), basic(0x173f52, 0.12));
    fin.rotation.z = -Math.PI / 2;
    fin.position.x = -31 - index * 5;
    swimmer.add(body, fin);
    swimmer.position.copy(point(toScene, -80, 300 + index * Math.min(170, Math.max(90, worldHeight / 6)), -2.62));
    group.add(swimmer);
    runtime.swimmers.push({ object: swimmer, baseY: swimmer.position.y, startX: -430 - index * 180, distance: 900, phase: index * 0.31, speed: 0.035 + index * 0.006 });
  }
}

function addFloatingParticles(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  options: {
    name: string;
    count: number;
    color: THREE.ColorRepresentation;
    opacity: number;
    radius: [number, number];
    speed: [number, number];
    travelX: [number, number];
    travelY: [number, number];
    spin: number;
  },
) {
  const geometry = new THREE.CircleGeometry(1, 6);
  const material = basic(options.color, options.opacity);
  for (let index = 0; index < options.count; index += 1) {
    const particle = new THREE.Mesh(geometry, material);
    particle.name = `decor:effect:${options.name}`;
    particle.position.copy(point(toScene, 42 + random() * 636, 180 + random() * Math.max(120, worldHeight - 320), -1.84));
    const radius = options.radius[0] + random() * (options.radius[1] - options.radius[0]);
    particle.scale.set(radius, radius * (0.55 + random() * 0.35), 1);
    group.add(particle);
    runtime.floating.push({
      object: particle,
      origin: particle.position.clone(),
      phase: random() * 6,
      speed: options.speed[0] + random() * (options.speed[1] - options.speed[0]),
      distanceX: options.travelX[0] + random() * (options.travelX[1] - options.travelX[0]),
      distanceY: options.travelY[0] + random() * (options.travelY[1] - options.travelY[0]),
      spin: options.spin,
    });
  }
}

function addAncientPulses(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  worldHeight: number,
  accent: THREE.ColorRepresentation,
) {
  for (let index = 0; index < 3; index += 1) {
    const material = basic(accent, 0.18);
    const pulse = new THREE.Mesh(new THREE.RingGeometry(26, 30, 48), material);
    pulse.name = "decor:effect:ancient-pulse";
    pulse.position.copy(point(toScene, WORLD_WIDTH / 2, 330 + index * Math.max(120, (worldHeight - 430) / 3), -2.74));
    pulse.scale.y = 0.28;
    group.add(pulse);
    runtime.pulsing.push({ object: pulse, material, phase: index * 1.4, speed: 0.42, baseScale: 1.2 + index * 0.18, opacity: 0.22 });
  }
}

function addBiomeEffects(
  scene: SceneDefinition,
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
) {
  switch (scene.id) {
    case "bamboo-valley":
      addDriftingBambooLeaves(group, runtime, toScene, random, worldHeight);
      break;
    case "tide-islands":
      addTideEffects(group, runtime, toScene, random, worldHeight, scene.palette.accent);
      break;
    case "obsidian-wastes":
      addFloatingParticles(group, runtime, toScene, random, worldHeight, { name: "ember", count: 9, color: 0xff7b38, opacity: 0.72, radius: [2, 4], speed: [0.9, 1.6], travelX: [4, 10], travelY: [18, 36], spin: 0 });
      break;
    case "sandstone-plateau":
      addFloatingParticles(group, runtime, toScene, random, worldHeight, { name: "sand-mote", count: 8, color: 0xf4d39b, opacity: 0.3, radius: [2, 4], speed: [0.3, 0.56], travelX: [28, 55], travelY: [3, 8], spin: 0 });
      break;
    case "silver-snow":
      addFloatingParticles(group, runtime, toScene, random, worldHeight, { name: "snowflake", count: 12, color: 0xf4fdff, opacity: 0.58, radius: [2, 4.5], speed: [0.22, 0.46], travelX: [12, 24], travelY: [18, 34], spin: 0.25 });
      break;
    case "sakura-island":
      addFloatingParticles(group, runtime, toScene, random, worldHeight, { name: "sakura-petal", count: 10, color: 0xffa8c2, opacity: 0.68, radius: [3, 5.5], speed: [0.34, 0.7], travelX: [20, 42], travelY: [10, 24], spin: 0.9 });
      break;
    case "fallen-realm":
      addAncientPulses(group, runtime, toScene, worldHeight, scene.palette.accent);
      break;
    case "sunshine-realm":
      addFloatingParticles(group, runtime, toScene, random, worldHeight, { name: "sun-mote", count: 8, color: 0xffd86a, opacity: 0.62, radius: [2.5, 4.5], speed: [0.3, 0.58], travelX: [6, 12], travelY: [11, 22], spin: 0.45 });
      break;
    case "world-tree":
      addFloatingParticles(group, runtime, toScene, random, worldHeight, { name: "canopy-spore", count: 10, color: 0x8fe5bc, opacity: 0.62, radius: [2, 4], speed: [0.2, 0.5], travelX: [8, 18], travelY: [14, 28], spin: 0 });
      break;
    default:
      break;
  }
}

export function buildSceneVisuals(
  scene: SceneDefinition,
  toScene: ScenePointAdapter,
  worldHeight = WORLD_HEIGHT,
) {
  const group = new THREE.Group();
  group.name = `scene-visuals:${scene.id}`;
  group.userData.theme = biomeThemes[scene.id] ?? "world-tree-canopy";
  const random = seededUnit(hashSceneId(scene.id));
  const runtime: SceneVisualRuntime = { swaying: [], floating: [], pulsing: [], swimmers: [], glowing: [] };

  group.add(new THREE.HemisphereLight(scene.palette.sky, scene.palette.boundary, 2.1));
  const keyLight = new THREE.DirectionalLight(0xfff4d4, 2.35);
  keyLight.position.set(-220, 360, 180);
  group.add(keyLight);
  const rimLight = new THREE.DirectionalLight(scene.palette.accent, 0.85);
  rimLight.position.set(250, 80, 120);
  group.add(rimLight);

  const mounted = mountSceneDecorationModels(scene.id, group, toScene, worldHeight);
  const floatingPhases = new Map<string, number>();
  for (const [index, decoration] of mounted.entries()) {
    const motion = decoration.motion;
    if (motion.kind === "sway") {
      runtime.swaying.push({ object: decoration.root, baseRotation: decoration.root.rotation.z, phase: random() * Math.PI * 2, speed: motion.speed ?? 0.7, strength: motion.strength ?? 0.025 });
    } else if (motion.kind === "float") {
      const layoutId = String(decoration.root.userData.layoutId ?? index);
      const phase = floatingPhases.get(layoutId) ?? random() * 6 + index * 0.23;
      floatingPhases.set(layoutId, phase);
      runtime.floating.push({ object: decoration.root, origin: decoration.root.position.clone(), phase, speed: motion.speed ?? 0.24, distanceX: motion.distanceX ?? 2, distanceY: motion.distanceY ?? 6, spin: motion.spin ?? 0.01 });
    } else if (motion.kind === "glow") {
      runtime.glowing.push({ object: decoration.root, phase: random() * Math.PI * 2 + index * 0.21, speed: motion.speed ?? 0.4, strength: motion.strength ?? 0.18 });
    }
  }
  addBiomeEffects(scene, group, runtime, toScene, random, worldHeight);

  runtimes.set(group, runtime);
  return group;
}

export function updateSceneVisuals(group: THREE.Group | null, elapsedSeconds: number, reducedMotion = false) {
  if (!group || reducedMotion) return;
  const runtime = runtimes.get(group);
  if (!runtime) return;

  for (const item of runtime.swaying) {
    item.object.rotation.z = item.baseRotation + Math.sin(elapsedSeconds * item.speed + item.phase) * item.strength;
  }
  for (const item of runtime.floating) {
    const layoutOrigin = item.object.userData.layoutOrigin;
    if (layoutOrigin instanceof THREE.Vector3) item.origin.copy(layoutOrigin);
    const wave = elapsedSeconds * item.speed + item.phase;
    item.object.position.x = item.origin.x + Math.sin(wave) * item.distanceX;
    item.object.position.y = item.origin.y + Math.cos(wave * 0.83) * item.distanceY;
    item.object.rotation.z = Math.sin(wave * 0.67) * item.spin;
  }
  for (const item of runtime.pulsing) {
    const progress = (elapsedSeconds * item.speed + item.phase) % 1;
    const scale = item.baseScale * (0.65 + progress * 1.55);
    item.object.scale.x = scale;
    item.object.scale.y = scale * 0.48;
    item.material.opacity = item.opacity * (1 - progress);
  }
  for (const swimmer of runtime.swimmers) {
    const progress = (elapsedSeconds * swimmer.speed + swimmer.phase) % 1;
    swimmer.object.position.x = swimmer.startX + swimmer.distance * progress;
    swimmer.object.position.y = swimmer.baseY + Math.sin(progress * Math.PI * 4) * 14;
    swimmer.object.rotation.z = Math.sin(progress * Math.PI * 4) * 0.08;
  }
  for (const item of runtime.glowing) {
    const brightness = 1 + Math.sin(elapsedSeconds * item.speed * Math.PI * 2 + item.phase) * item.strength;
    item.object.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial) || material.emissiveIntensity <= 0) continue;
        const base = Number(material.userData.baseEmissiveIntensity ?? 0.3);
        material.emissiveIntensity = base * brightness;
      }
    });
  }
}
