import * as THREE from "three";
import type { SceneDefinition, SceneVisualLayer } from "../content/schemas";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";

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

interface SceneVisualRuntime {
  swaying: SwayingObject[];
  floating: FloatingObject[];
  pulsing: PulsingObject[];
  swimmers: SwimmingShadow[];
}

const runtimes = new WeakMap<THREE.Group, SceneVisualRuntime>();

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

function basic(color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false });
}

function toyMaterial(color: THREE.ColorRepresentation, roughness = 0.7, emissive?: THREE.ColorRepresentation) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
    emissive: emissive ?? 0x000000,
    emissiveIntensity: emissive ? 0.28 : 0,
  });
}

function point(toScene: ScenePointAdapter, x: number, y: number, z: number) {
  const position = toScene(x, y);
  position.z = z;
  return position;
}

interface DecorAnchor {
  x: number;
  y: number;
  side: -1 | 1;
}

function concreteAnchors(random: () => number, worldHeight: number): DecorAnchor[] {
  const jitter = () => (random() - 0.5) * 18;
  return [
    { x: 58 + jitter(), y: 250 + jitter(), side: -1 },
    { x: WORLD_WIDTH - 58 + jitter(), y: 285 + jitter(), side: 1 },
    { x: 68 + jitter(), y: Math.max(390, worldHeight * 0.53) + jitter(), side: -1 },
    { x: WORLD_WIDTH - 68 + jitter(), y: Math.max(430, worldHeight * 0.58) + jitter(), side: 1 },
    { x: 78 + jitter(), y: worldHeight - 108 + jitter(), side: -1 },
    { x: WORLD_WIDTH - 78 + jitter(), y: worldHeight - 122 + jitter(), side: 1 },
  ];
}

function mountModel(
  group: THREE.Group,
  model: THREE.Group,
  type: string,
  toScene: ScenePointAdapter,
  anchor: DecorAnchor,
  z = -2.14,
) {
  model.name = `decor:model:${type}`;
  model.userData.modelType = type;
  model.userData.anchorSide = anchor.side;
  model.position.copy(point(toScene, anchor.x, anchor.y, z));
  group.add(model);
  return model;
}

function addGroundShadow(model: THREE.Group, width: number, height: number) {
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 18), basic(0x10221a, 0.13));
  shadow.name = "decor:model-shadow";
  shadow.scale.set(width, height, 1);
  shadow.position.set(5, -4, -0.7);
  model.add(shadow);
}

function addAmbientPattern(
  group: THREE.Group,
  scene: SceneDefinition,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
) {
  const pattern = new THREE.Group();
  pattern.name = "ambient-pattern";
  scene.visualLayers.forEach((layer, layerIndex) => {
    const geometry = geometryFor(layer);
    const material = basic(scene.palette[layer.colorRole], Math.min(layer.opacity, 0.035));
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
      position.z = -3.45 + layerIndex * 0.06;
      quaternion.setFromAxisAngle(zAxis, layer.rotation + (random() - 0.5) * 0.6);
      if (layer.kind === "bar") scale.set(size * 2.8, Math.max(3, size * 0.12), 1);
      else scale.set(size, size, 1);
      matrix.compose(position, quaternion, scale);
      instances.setMatrixAt(index, matrix);
    }
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingBox();
    instances.computeBoundingSphere();
    pattern.add(instances);
  });
  group.add(pattern);
}

function addGrassland(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
) {
  group.userData.theme = "wind-grassland";
  const anchors = concreteAnchors(random, worldHeight);
  const bladeGeometry = new THREE.ConeGeometry(7, 44, 7);
  const grassMaterials = [
    toyMaterial(0x55a947, 0.72, 0x1d5f2d),
    toyMaterial(0x7bc956, 0.72, 0x2e7430),
    toyMaterial(0x9bd95d, 0.72, 0x356f27),
  ];

  anchors.forEach((anchor, index) => {
    const tuft = new THREE.Group();
    addGroundShadow(tuft, 26, 10);
    for (let blade = 0; blade < 6; blade += 1) {
      const mesh = new THREE.Mesh(bladeGeometry, grassMaterials[blade % grassMaterials.length]);
      mesh.position.set((blade - 2.5) * 8.5, 20 - Math.abs(blade - 2.5) * 2.2, blade % 2 === 0 ? 4 : 0);
      mesh.scale.set(0.82 + (blade % 2) * 0.18, 0.82 + random() * 0.32, 0.78);
      mesh.rotation.z = (blade - 2.5) * 0.13;
      tuft.add(mesh);
    }
    mountModel(group, tuft, "grass-clump", toScene, anchor);
    runtime.swaying.push({ object: tuft, baseRotation: anchor.side * 0.025, phase: random() * Math.PI * 2, speed: 1.2 + random() * 0.55, strength: 0.045 });

    if (index < 2 || index >= 4) {
      const flowers = new THREE.Group();
      addGroundShadow(flowers, 17, 7);
      const petalColors = [0xff7192, 0xffcf4d, 0x78b8ff];
      for (let flowerIndex = 0; flowerIndex < 3; flowerIndex += 1) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 22 + flowerIndex * 3, 7), toyMaterial(0x3f8b43));
        stem.position.set((flowerIndex - 1) * 10, 11 + flowerIndex * 1.5, 1);
        flowers.add(stem);
        const bloom = new THREE.Group();
        bloom.position.set((flowerIndex - 1) * 10, 24 + flowerIndex * 3, 3);
        for (let petal = 0; petal < 5; petal += 1) {
          const angle = petal / 5 * Math.PI * 2;
          const mesh = new THREE.Mesh(new THREE.SphereGeometry(3.6, 8, 6), toyMaterial(petalColors[(flowerIndex + index) % petalColors.length]));
          mesh.scale.set(1.25, 0.72, 0.55);
          mesh.position.set(Math.cos(angle) * 4.8, Math.sin(angle) * 4.8, 0);
          mesh.rotation.z = angle;
          bloom.add(mesh);
        }
        bloom.add(new THREE.Mesh(new THREE.SphereGeometry(3.4, 9, 7), toyMaterial(0xffd848)));
        flowers.add(bloom);
      }
      const flowerAnchor = { ...anchor, x: anchor.x - anchor.side * 12, y: anchor.y + 8 };
      mountModel(group, flowers, "wildflower-cluster", toScene, flowerAnchor, -1.98);
      runtime.swaying.push({ object: flowers, baseRotation: 0, phase: random() * 6, speed: 1.05, strength: 0.035 });
    }
  });
}

function addBambooValley(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "bamboo-monsoon";
  const anchors = concreteAnchors(random, worldHeight);
  const stalkGeometry = new THREE.CylinderGeometry(5, 6, 32, 8);
  const stalkMaterial = toyMaterial(0x69ae42);
  const nodeMaterial = toyMaterial(0x3f7f36);
  const leafGeometry = new THREE.SphereGeometry(1, 7, 4);
  const leafMaterial = toyMaterial(0x2f8747);
  anchors.forEach((anchor) => {
    const bamboo = new THREE.Group();
    addGroundShadow(bamboo, 25, 10);
    for (let stalkIndex = 0; stalkIndex < 2; stalkIndex += 1) {
      const stalkX = (stalkIndex - 0.5) * 13;
      for (let segment = 0; segment < 3; segment += 1) {
        const stalk = new THREE.Mesh(stalkGeometry, stalkMaterial);
        stalk.position.set(stalkX, 15 + segment * 29, stalkIndex * 2);
        stalk.rotation.z = anchor.side * (0.025 + stalkIndex * 0.018);
        bamboo.add(stalk);
        const node = new THREE.Mesh(new THREE.TorusGeometry(5.7, 1.15, 5, 10), nodeMaterial);
        node.position.set(stalkX, 31 + segment * 29, stalkIndex * 2 + 0.4);
        bamboo.add(node);
      }
      for (let leaf = 0; leaf < 3; leaf += 1) {
        const mesh = new THREE.Mesh(leafGeometry, leafMaterial);
        mesh.scale.set(12 + random() * 4, 3, 2.2);
        mesh.position.set(stalkX + anchor.side * (10 + leaf * 3), 30 + leaf * 22, 5);
        mesh.rotation.z = anchor.side * (0.45 + leaf * 0.15);
        bamboo.add(mesh);
      }
    }
    mountModel(group, bamboo, "bamboo-cluster", toScene, anchor, -2.12);
    runtime.swaying.push({ object: bamboo, baseRotation: 0, phase: random() * 6, speed: 0.72 + random() * 0.38, strength: 0.035 + random() * 0.025 });
  });
  const driftingLeafGeometry = new THREE.CircleGeometry(1, 5);
  const driftingLeafMaterial = basic(palette.accent, 0.52);
  for (let index = 0; index < 8; index += 1) {
    const mesh = new THREE.Mesh(driftingLeafGeometry, driftingLeafMaterial);
    mesh.name = "decor:drifting-bamboo-leaf";
    mesh.position.copy(point(toScene, 80 + random() * 560, 180 + random() * Math.max(100, worldHeight - 300), -2.7));
    mesh.scale.set(10 + random() * 8, 3 + random() * 2, 1);
    group.add(mesh);
    runtime.floating.push({ object: mesh, origin: mesh.position.clone(), phase: random() * 6, speed: 0.55 + random() * 0.6, distanceX: 24 + random() * 38, distanceY: 8 + random() * 14, spin: 0.5 + random() });
  }
}

function addTideIslands(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "living-tide";
  for (let index = 0; index < 5; index += 1) {
    const material = basic(palette.accent, 0.24);
    const ring = new THREE.Mesh(new THREE.RingGeometry(10, 13, 36), material);
    ring.name = "decor:water-ripple";
    ring.position.copy(point(toScene, 90 + random() * 540, 190 + random() * Math.max(120, worldHeight - 350), -2.72));
    ring.scale.y = 0.48;
    group.add(ring);
    runtime.pulsing.push({ object: ring, material, phase: random() * 6, speed: 0.52 + random() * 0.35, baseScale: 0.8 + random() * 0.7, opacity: 0.26 });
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
    swimmer.position.copy(point(toScene, -80, 260 + index * Math.min(150, Math.max(80, worldHeight / 6)), -2.62));
    group.add(swimmer);
    runtime.swimmers.push({ object: swimmer, baseY: swimmer.position.y, startX: -430 - index * 180, distance: 900, phase: index * 0.31, speed: 0.035 + index * 0.006 });
  }
  const anchors = concreteAnchors(random, worldHeight);
  anchors.forEach((anchor, index) => {
    const reef = new THREE.Group();
    addGroundShadow(reef, 29, 11);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(16, 0), toyMaterial(index % 2 ? 0x4da8a5 : 0x5c8f9f));
    rock.scale.set(1.25, 0.66, 0.7);
    reef.add(rock);
    const coralMaterial = toyMaterial(index % 3 === 0 ? 0xff6f76 : index % 3 === 1 ? 0xffa85c : 0xb76bd6);
    for (let branch = 0; branch < 3; branch += 1) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 4.2, 24 + branch * 7, 7), coralMaterial);
      stem.position.set((branch - 1) * 10, 13 + branch * 3, 5);
      stem.rotation.z = (branch - 1) * 0.2;
      reef.add(stem);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(4.2, 8, 6), coralMaterial);
      tip.position.set((branch - 1) * 10 + (branch - 1) * 4, 27 + branch * 9, 5);
      reef.add(tip);
    }
    if (index % 2 === 1) {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), toyMaterial(0xffd4a3));
      shell.scale.set(1.15, 0.55, 0.75);
      shell.position.set(anchor.side * -24, 2, 4);
      shell.rotation.z = anchor.side * 0.3;
      reef.add(shell);
    }
    mountModel(group, reef, "coral-reef", toScene, anchor, -2.17);
    runtime.swaying.push({ object: reef, baseRotation: 0, phase: random() * 6, speed: 0.55, strength: 0.018 });
  });
}

function addObsidianWastes(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "obsidian-eruption";
  const anchors = concreteAnchors(random, worldHeight);
  anchors.forEach((anchor, index) => {
    const outcrop = new THREE.Group();
    addGroundShadow(outcrop, 31, 11);
    const obsidian = toyMaterial(index % 2 ? 0x2d2239 : 0x191824, 0.34);
    const lava = toyMaterial(0xff6b20, 0.42, 0xff3a00);
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(19 + index % 3 * 3, 0), obsidian);
    boulder.scale.set(1.24, 0.72, 0.86);
    boulder.rotation.set(0.25, 0.2, anchor.side * 0.12);
    outcrop.add(boulder);
    for (let shardIndex = 0; shardIndex < 2; shardIndex += 1) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(7 + shardIndex * 2, 34 + shardIndex * 11, 5), obsidian);
      shard.position.set((shardIndex ? 1 : -1) * 16, 17 + shardIndex * 5, 5);
      shard.rotation.z = (shardIndex ? 1 : -1) * 0.24;
      outcrop.add(shard);
    }
    const vent = new THREE.Mesh(new THREE.TorusGeometry(11, 2.8, 7, 16), lava);
    vent.scale.y = 0.38;
    vent.position.set(0, 2, 13);
    vent.rotation.z = anchor.side * 0.18;
    outcrop.add(vent);
    mountModel(group, outcrop, "obsidian-lava-outcrop", toScene, anchor, -2.13);
  });
  const emberGeometry = new THREE.SphereGeometry(2.4, 6, 4);
  const emberMaterial = basic(palette.accent, 0.72);
  for (let index = 0; index < 8; index += 1) {
    const ember = new THREE.Mesh(emberGeometry, emberMaterial);
    ember.name = "decor:ember";
    ember.position.copy(point(toScene, 54 + random() * 612, 210 + random() * Math.max(80, worldHeight - 350), -1.92));
    group.add(ember);
    runtime.floating.push({ object: ember, origin: ember.position.clone(), phase: random() * 6, speed: 0.9 + random(), distanceX: 5 + random() * 8, distanceY: 18 + random() * 22, spin: 0 });
  }
}

function addSandstonePlateau(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "wind-carved-desert";
  const anchors = concreteAnchors(random, worldHeight);
  anchors.forEach((anchor, index) => {
    const model = new THREE.Group();
    addGroundShadow(model, 28, 10);
    if (index % 2 === 0) {
      const green = toyMaterial(0x4d8f58);
      const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(7, 37, 6, 9), green);
      trunk.position.y = 25;
      model.add(trunk);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(4.2, 18, 5, 8), green);
        arm.position.set(side * 10, 24 + (side > 0 ? 4 : -5), 2);
        arm.rotation.z = side * 0.68;
        model.add(arm);
      }
      mountModel(group, model, "desert-cactus", toScene, anchor, -2.08);
      runtime.swaying.push({ object: model, baseRotation: 0, phase: random() * 6, speed: 0.55, strength: 0.018 });
    } else {
      const sandstone = toyMaterial(index % 3 === 0 ? 0xc98149 : 0xe0a15e);
      const column = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 54, 8), sandstone);
      column.position.y = 27;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(28, 8, 16), sandstone);
      cap.position.y = 56;
      const block = new THREE.Mesh(new THREE.BoxGeometry(32, 15, 20), toyMaterial(0xb86f43));
      block.position.set(anchor.side * 13, 0, -1);
      block.rotation.z = anchor.side * 0.14;
      model.add(column, cap, block);
      mountModel(group, model, "sandstone-ruin", toScene, anchor, -2.18);
    }
  });
  for (let index = 0; index < 4; index += 1) {
    const material = basic(palette.accent, 0.2);
    const dune = new THREE.Mesh(new THREE.RingGeometry(18, 22, 32, 1, 0, Math.PI), material);
    dune.name = "decor:dune-ridge";
    dune.position.copy(point(toScene, 65 + random() * 590, 190 + random() * Math.max(120, worldHeight - 340), -2.7));
    dune.scale.set(1.8 + random(), 0.42, 1);
    group.add(dune);
    runtime.pulsing.push({ object: dune, material, phase: random() * 6, speed: 0.22, baseScale: 1, opacity: 0.21 });
  }
  const dustMaterial = basic(palette.sky, 0.24);
  for (let index = 0; index < 8; index += 1) {
    const dust = new THREE.Mesh(new THREE.CircleGeometry(2 + random() * 3, 8), dustMaterial);
    dust.name = "decor:sand-mote";
    dust.position.copy(point(toScene, 50 + random() * 620, 200 + random() * Math.max(100, worldHeight - 350), -2.1));
    group.add(dust);
    runtime.floating.push({ object: dust, origin: dust.position.clone(), phase: random() * 6, speed: 0.35 + random() * 0.35, distanceX: 32 + random() * 38, distanceY: 4 + random() * 8, spin: 0 });
  }
}

function addSilverSnow(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "silver-blizzard";
  const anchors = concreteAnchors(random, worldHeight);
  anchors.forEach((anchor, index) => {
    const model = new THREE.Group();
    addGroundShadow(model, 29, 10);
    if (index % 2 === 0) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 42, 7), toyMaterial(0x6b584d));
      trunk.position.y = 21;
      model.add(trunk);
      const pine = toyMaterial(0x27756d);
      const snow = toyMaterial(0xeafaff, 0.92);
      for (let tier = 0; tier < 3; tier += 1) {
        const branches = new THREE.Mesh(new THREE.ConeGeometry(23 - tier * 4, 31, 8), pine);
        branches.position.y = 33 + tier * 20;
        model.add(branches);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(19 - tier * 4, 8, 8), snow);
        cap.position.y = 48 + tier * 20;
        model.add(cap);
      }
      mountModel(group, model, "snow-pine", toScene, anchor, -2.1);
      runtime.swaying.push({ object: model, baseRotation: 0, phase: random() * 6, speed: 0.42, strength: 0.018 });
    } else {
      const ice = toyMaterial(0x78d8f0, 0.28, 0x3aa8d4);
      for (let crystalIndex = 0; crystalIndex < 4; crystalIndex += 1) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(10 + crystalIndex * 2, 0), ice);
        crystal.scale.set(0.7, 1.6 + crystalIndex * 0.18, 0.72);
        crystal.position.set((crystalIndex - 1.5) * 10, 13 + crystalIndex * 4, crystalIndex % 2 * 3);
        crystal.rotation.z = (crystalIndex - 1.5) * 0.16;
        model.add(crystal);
      }
      mountModel(group, model, "ice-crystal-cluster", toScene, anchor, -2.04);
    }
  });
  const snowMaterial = basic(palette.accent, 0.48);
  for (let index = 0; index < 12; index += 1) {
    const snow = new THREE.Mesh(new THREE.CircleGeometry(1.5 + random() * 3.2, 7), snowMaterial);
    snow.name = "decor:snow-drift";
    snow.position.copy(point(toScene, 32 + random() * 656, 180 + random() * Math.max(120, worldHeight - 310), -2));
    group.add(snow);
    runtime.floating.push({ object: snow, origin: snow.position.clone(), phase: random() * 6, speed: 0.24 + random() * 0.28, distanceX: 12 + random() * 20, distanceY: 16 + random() * 26, spin: 0.2 });
  }
}

function addSakuraIsland(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "sakura-bloom";
  const anchors = concreteAnchors(random, worldHeight);
  anchors.slice(0, 4).forEach((anchor) => {
    const tree = new THREE.Group();
    addGroundShadow(tree, 30, 11);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 52, 8), toyMaterial(0x7b4f56));
    trunk.position.y = 26;
    const crownMaterial = toyMaterial(0xf38fb4, 0.82);
    for (let crown = 0; crown < 4; crown += 1) {
      const blossom = new THREE.Mesh(new THREE.IcosahedronGeometry(16 + random() * 7, 1), crownMaterial);
      blossom.scale.z = 0.36;
      blossom.position.set((crown - 1.5) * 12, 54 - Math.abs(crown - 1.5) * 4, 2);
      tree.add(blossom);
    }
    tree.add(trunk);
    mountModel(group, tree, "sakura-tree", toScene, anchor, -2.18);
    runtime.swaying.push({ object: tree, baseRotation: 0, phase: random() * 6, speed: 0.62, strength: 0.025 });
  });
  anchors.slice(4).forEach((anchor) => {
    const lantern = new THREE.Group();
    addGroundShadow(lantern, 20, 8);
    const stone = toyMaterial(0x9caaa2);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 34, 7), stone);
    post.position.y = 17;
    const house = new THREE.Mesh(new THREE.BoxGeometry(21, 18, 16), toyMaterial(0xf0c478, 0.75, 0xffa82e));
    house.position.y = 42;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(18, 9, 4), toyMaterial(0x6e696c));
    roof.position.y = 55;
    roof.rotation.y = Math.PI / 4;
    lantern.add(post, house, roof);
    mountModel(group, lantern, "stone-lantern", toScene, anchor, -2.12);
  });
  const petalMaterial = basic(new THREE.Color(palette.accent).lerp(new THREE.Color(palette.sky), 0.35), 0.66);
  for (let index = 0; index < 14; index += 1) {
    const petal = new THREE.Mesh(new THREE.CircleGeometry(1, 5), petalMaterial);
    petal.name = "decor:sakura-petal";
    petal.position.copy(point(toScene, 38 + random() * 644, 175 + random() * Math.max(120, worldHeight - 300), -1.86));
    petal.scale.set(5 + random() * 4, 2 + random() * 1.5, 1);
    group.add(petal);
    runtime.floating.push({ object: petal, origin: petal.position.clone(), phase: random() * 6, speed: 0.34 + random() * 0.38, distanceX: 20 + random() * 28, distanceY: 11 + random() * 18, spin: 0.7 + random() });
  }
}

function addFallenRealm(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "ancient-crystal-pulse";
  const anchors = concreteAnchors(random, worldHeight);
  anchors.forEach((anchor, index) => {
    const relic = new THREE.Group();
    addGroundShadow(relic, 31, 11);
    const ruin = toyMaterial(index % 2 ? 0x75637d : 0x56516e);
    const base = new THREE.Mesh(new THREE.BoxGeometry(42, 13, 24), ruin);
    base.position.y = 4;
    relic.add(base);
    if (index % 2 === 0) {
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(20, 62, 22), ruin);
      monolith.position.y = 40;
      monolith.rotation.z = anchor.side * 0.09;
      const rune = new THREE.Mesh(new THREE.TorusKnotGeometry(6, 1.6, 32, 5), toyMaterial(0x69f0db, 0.32, 0x2ed8bd));
      rune.position.set(0, 43, 13);
      rune.scale.y = 1.35;
      relic.add(monolith, rune);
      mountModel(group, relic, "rune-monolith", toScene, anchor, -2.08);
    } else {
      const crystalMaterial = toyMaterial(0xa77bff, 0.24, 0x7c4dff);
      for (let crystalIndex = 0; crystalIndex < 4; crystalIndex += 1) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(10 + crystalIndex * 2, 0), crystalMaterial);
        crystal.scale.set(0.65, 1.55 + crystalIndex * 0.18, 0.7);
        crystal.position.set((crystalIndex - 1.5) * 11, 17 + crystalIndex * 5, 4);
        crystal.rotation.z = (crystalIndex - 1.5) * 0.14;
        relic.add(crystal);
      }
      mountModel(group, relic, "ancient-crystal-relic", toScene, anchor, -2.04);
    }
  });
  for (let index = 0; index < 4; index += 1) {
    const material = basic(palette.accent, 0.2);
    const pulse = new THREE.Mesh(new THREE.RingGeometry(26, 30, 48), material);
    pulse.name = "decor:ancient-pulse-ring";
    pulse.position.copy(point(toScene, WORLD_WIDTH / 2, 250 + index * Math.max(95, (worldHeight - 360) / 4), -2.74));
    pulse.scale.y = 0.28;
    group.add(pulse);
    runtime.pulsing.push({ object: pulse, material, phase: index * 1.4, speed: 0.42, baseScale: 1.2 + index * 0.18, opacity: 0.24 });
  }
}

function addSunshineRealm(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "sunlit-sky-temple";
  const anchors = concreteAnchors(random, worldHeight);
  anchors.forEach((anchor, index) => {
    const model = new THREE.Group();
    if (index % 2 === 0) {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(25, 21, 12, 8), toyMaterial(0x70bc67));
      const underside = new THREE.Mesh(new THREE.ConeGeometry(21, 34, 8), toyMaterial(0x92704f));
      underside.position.y = -19;
      underside.rotation.z = Math.PI;
      const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 1), toyMaterial(0xffd65a, 0.7, 0xffb629));
      flower.position.set(anchor.side * -8, 12, 4);
      model.add(top, underside, flower);
      mountModel(group, model, "floating-garden-island", toScene, anchor, -2.22);
    } else {
      const marble = toyMaterial(0xf5e7bc);
      const gold = toyMaterial(0xe8b94f, 0.45, 0xffd65a);
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(13, 10, 7), toyMaterial(0xdff6ff));
      cloud.scale.set(1.7, 0.48, 0.72);
      cloud.position.y = -4;
      const column = new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 50, 9), marble);
      column.position.y = 25;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(27, 8, 18), gold);
      capital.position.y = 53;
      model.add(cloud, column, capital);
      mountModel(group, model, "sun-temple-column", toScene, anchor, -2.15);
    }
    runtime.floating.push({ object: model, origin: model.position.clone(), phase: random() * 6, speed: 0.22 + random() * 0.18, distanceX: 3, distanceY: 7 + random() * 5, spin: 0.025 });
  });
  for (let index = 0; index < 8; index += 1) {
    const mote = new THREE.Mesh(new THREE.OctahedronGeometry(3 + random() * 2, 0), basic(palette.accent, 0.58));
    mote.name = "decor:sun-mote";
    mote.position.copy(point(toScene, 46 + random() * 628, 185 + random() * Math.max(120, worldHeight - 330), -1.8));
    group.add(mote);
    runtime.floating.push({ object: mote, origin: mote.position.clone(), phase: random() * 6, speed: 0.35 + random() * 0.3, distanceX: 8, distanceY: 13 + random() * 13, spin: 0.5 });
  }
}

function addWorldTree(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "world-tree-canopy";
  const anchors = concreteAnchors(random, worldHeight);
  anchors.forEach((anchor, index) => {
    const grove = new THREE.Group();
    addGroundShadow(grove, 34, 12);
    const bark = toyMaterial(index % 2 ? 0x76533a : 0x654630);
    const root = new THREE.Mesh(new THREE.CylinderGeometry(8, 18, 76, 9), bark);
    root.position.set(anchor.side * 8, 30, 0);
    root.rotation.z = anchor.side * 0.42;
    grove.add(root);
    const leaves = toyMaterial(index % 2 ? 0x3b9c65 : 0x56ad62);
    for (let crownIndex = 0; crownIndex < 3; crownIndex += 1) {
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(19 + crownIndex * 3, 1), leaves);
      crown.scale.z = 0.58;
      crown.position.set((crownIndex - 1) * 18 + anchor.side * 20, 66 + Math.abs(crownIndex - 1) * -5, 2);
      grove.add(crown);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 15, 7), toyMaterial(0xf2dfc0));
    stem.position.set(anchor.side * -18, 8, 6);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), toyMaterial(index % 2 ? 0x68d4bf : 0xf184a6, 0.68, palette.accent));
    cap.position.set(anchor.side * -18, 17, 6);
    cap.scale.y = 0.58;
    grove.add(stem, cap);
    mountModel(group, grove, "world-tree-grove", toScene, anchor, -2.16);
    runtime.swaying.push({ object: grove, baseRotation: 0, phase: random() * 6, speed: 0.38 + random() * 0.2, strength: 0.025 });
  });
  const glowMaterial = basic(palette.accent, 0.58);
  for (let index = 0; index < 10; index += 1) {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(2 + random() * 2.4, 7, 5), glowMaterial);
    glow.name = "decor:canopy-spore";
    glow.position.copy(point(toScene, 44 + random() * 632, 180 + random() * Math.max(120, worldHeight - 320), -1.75));
    group.add(glow);
    runtime.floating.push({ object: glow, origin: glow.position.clone(), phase: random() * 6, speed: 0.2 + random() * 0.35, distanceX: 10 + random() * 12, distanceY: 14 + random() * 20, spin: 0 });
  }
}

export function buildSceneVisuals(
  scene: SceneDefinition,
  toScene: ScenePointAdapter,
  worldHeight = WORLD_HEIGHT,
) {
  const group = new THREE.Group();
  group.name = `scene-visuals:${scene.id}`;
  const random = seededUnit(hashSceneId(scene.id));
  const runtime: SceneVisualRuntime = { swaying: [], floating: [], pulsing: [], swimmers: [] };

  addAmbientPattern(group, scene, toScene, random, worldHeight);
  group.add(new THREE.HemisphereLight(scene.palette.sky, scene.palette.boundary, 1.7));
  const keyLight = new THREE.DirectionalLight(scene.palette.accent, 2.1);
  keyLight.position.set(-220, 360, 160);
  group.add(keyLight);

  switch (scene.id) {
    case "wind-island": addGrassland(group, runtime, toScene, random, worldHeight); break;
    case "bamboo-valley": addBambooValley(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "tide-islands": addTideIslands(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "obsidian-wastes": addObsidianWastes(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "sandstone-plateau": addSandstonePlateau(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "silver-snow": addSilverSnow(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "sakura-island": addSakuraIsland(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "fallen-realm": addFallenRealm(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "sunshine-realm": addSunshineRealm(group, runtime, toScene, random, worldHeight, scene.palette); break;
    case "world-tree": addWorldTree(group, runtime, toScene, random, worldHeight, scene.palette); break;
    default: addWorldTree(group, runtime, toScene, random, worldHeight, scene.palette); break;
  }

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
}
