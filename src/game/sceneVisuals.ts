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

function dimensional(color: THREE.ColorRepresentation, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, depthWrite: false });
}

function point(toScene: ScenePointAdapter, x: number, y: number, z: number) {
  const position = toScene(x, y);
  position.z = z;
  return position;
}

function edgePosition(random: () => number, worldHeight: number, inset = 48) {
  const left = random() > 0.5;
  return {
    x: left ? inset + random() * 32 : WORLD_WIDTH - inset - random() * 32,
    y: 178 + random() * Math.max(100, worldHeight - 330),
    side: left ? -1 : 1,
  };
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
    const material = basic(scene.palette[layer.colorRole], Math.min(layer.opacity, 0.12));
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

function addRock(
  group: THREE.Group,
  toScene: ScenePointAdapter,
  x: number,
  y: number,
  size: number,
  color: THREE.ColorRepresentation,
  rotation = 0,
) {
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 16), basic(0x10221a, 0.16));
  shadow.position.copy(point(toScene, x + size * 0.18, y + size * 0.24, -2.64));
  shadow.scale.set(size * 0.72, size * 0.42, 1);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), dimensional(color));
  rock.name = "decor:rock-3d";
  rock.position.copy(point(toScene, x, y, -2.35));
  rock.scale.set(0.82, 0.62, 0.34);
  rock.rotation.set(0.38, -0.25, rotation);
  group.add(shadow, rock);
}

function addGrassland(
  group: THREE.Group,
  runtime: SceneVisualRuntime,
  toScene: ScenePointAdapter,
  random: () => number,
  worldHeight: number,
  palette: SceneDefinition["palette"],
) {
  group.userData.theme = "wind-grassland";
  const bladeGeometry = new THREE.ConeGeometry(3, 26, 5);
  const bladeMaterial = dimensional(new THREE.Color(palette.boundary).lerp(new THREE.Color(palette.ground), 0.36));
  for (let cluster = 0; cluster < 16; cluster += 1) {
    const edge = edgePosition(random, worldHeight, 44);
    const tuft = new THREE.Group();
    tuft.name = "decor:wind-grass";
    tuft.position.copy(point(toScene, edge.x, edge.y, -2.28));
    for (let blade = 0; blade < 3; blade += 1) {
      const mesh = new THREE.Mesh(bladeGeometry, bladeMaterial);
      mesh.position.x = (blade - 1) * 6;
      mesh.position.y = -Math.abs(blade - 1) * 2;
      mesh.scale.setScalar(0.72 + random() * 0.52);
      mesh.rotation.z = (blade - 1) * 0.17;
      tuft.add(mesh);
    }
    group.add(tuft);
    runtime.swaying.push({ object: tuft, baseRotation: edge.side * 0.04, phase: random() * Math.PI * 2, speed: 1.35 + random(), strength: 0.06 + random() * 0.05 });
  }
  for (let index = 0; index < 7; index += 1) {
    const edge = edgePosition(random, worldHeight, 58);
    const flower = new THREE.Group();
    flower.name = "decor:wildflower";
    flower.position.copy(point(toScene, edge.x, edge.y, -2.05));
    const center = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), dimensional(palette.accent));
    for (let petal = 0; petal < 5; petal += 1) {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(4, 8), basic(palette.sky, 0.9));
      const angle = petal / 5 * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * 5.5, Math.sin(angle) * 5.5, -0.2);
      flower.add(mesh);
    }
    flower.add(center);
    group.add(flower);
    runtime.swaying.push({ object: flower, baseRotation: 0, phase: random() * 6, speed: 1.1, strength: 0.04 });
  }
  for (let index = 0; index < 5; index += 1) {
    const edge = edgePosition(random, worldHeight, 54);
    addRock(group, toScene, edge.x, edge.y, 13 + random() * 8, palette.boundary, random());
  }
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
  const stalkGeometry = new THREE.CylinderGeometry(5, 6, 76, 8, 5);
  const stalkMaterial = dimensional(new THREE.Color(palette.accent).lerp(new THREE.Color(palette.ground), 0.42));
  const leafGeometry = new THREE.SphereGeometry(1, 7, 4);
  const leafMaterial = dimensional(palette.boundary);
  for (let index = 0; index < 11; index += 1) {
    const edge = edgePosition(random, worldHeight, 43);
    const bamboo = new THREE.Group();
    bamboo.name = "decor:bamboo-3d";
    bamboo.position.copy(point(toScene, edge.x, edge.y, -2.16));
    const stalk = new THREE.Mesh(stalkGeometry, stalkMaterial);
    stalk.scale.y = 0.76 + random() * 0.7;
    stalk.rotation.z = edge.side * (0.02 + random() * 0.05);
    bamboo.add(stalk);
    for (let leaf = 0; leaf < 4; leaf += 1) {
      const mesh = new THREE.Mesh(leafGeometry, leafMaterial);
      mesh.scale.set(10 + random() * 6, 2.4, 1.8);
      mesh.position.set(edge.side * (8 + random() * 9), -24 + leaf * 17, 2);
      mesh.rotation.z = edge.side * (0.4 + random() * 0.45);
      bamboo.add(mesh);
    }
    group.add(bamboo);
    runtime.swaying.push({ object: bamboo, baseRotation: 0, phase: random() * 6, speed: 0.72 + random() * 0.38, strength: 0.035 + random() * 0.025 });
  }
  const driftingLeafGeometry = new THREE.CircleGeometry(1, 5);
  const driftingLeafMaterial = basic(palette.accent, 0.52);
  for (let index = 0; index < 14; index += 1) {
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
  for (let index = 0; index < 8; index += 1) {
    const material = basic(palette.accent, 0.24);
    const ring = new THREE.Mesh(new THREE.RingGeometry(10, 13, 36), material);
    ring.name = "decor:water-ripple";
    ring.position.copy(point(toScene, 90 + random() * 540, 190 + random() * Math.max(120, worldHeight - 350), -2.72));
    ring.scale.y = 0.48;
    group.add(ring);
    runtime.pulsing.push({ object: ring, material, phase: random() * 6, speed: 0.52 + random() * 0.35, baseScale: 0.8 + random() * 0.7, opacity: 0.26 });
  }
  for (let index = 0; index < 3; index += 1) {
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
  for (let index = 0; index < 6; index += 1) {
    const edge = edgePosition(random, worldHeight, 48);
    addRock(group, toScene, edge.x, edge.y, 14 + random() * 11, palette.boundary, random());
  }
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
  for (let index = 0; index < 9; index += 1) {
    const edge = edgePosition(random, worldHeight, 48);
    const shard = new THREE.Mesh(new THREE.ConeGeometry(9 + random() * 6, 38 + random() * 28, 5), dimensional(palette.boundary, 0.5));
    shard.name = "decor:obsidian-spire";
    shard.position.copy(point(toScene, edge.x, edge.y, -2.13));
    shard.rotation.z = edge.side * (0.15 + random() * 0.22);
    group.add(shard);
  }
  for (let index = 0; index < 10; index += 1) {
    const y = 190 + random() * Math.max(100, worldHeight - 340);
    const edge = edgePosition(random, worldHeight, 50);
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(4, 54 + random() * 54), basic(palette.accent, 0.58));
    crack.name = "decor:magma-vein";
    crack.position.copy(point(toScene, edge.x, y, -2.56));
    crack.rotation.z = (random() - 0.5) * 0.8;
    group.add(crack);
    runtime.swaying.push({ object: crack, baseRotation: crack.rotation.z, phase: random() * 6, speed: 1.8 + random(), strength: 0.018 });
  }
  const emberGeometry = new THREE.SphereGeometry(2.4, 6, 4);
  const emberMaterial = basic(palette.accent, 0.72);
  for (let index = 0; index < 15; index += 1) {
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
  for (let index = 0; index < 8; index += 1) {
    const edge = edgePosition(random, worldHeight, 48);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(9 + random() * 5, 15 + random() * 7, 42 + random() * 52, 7), dimensional(palette.boundary));
    pillar.name = "decor:sandstone-pillar";
    pillar.position.copy(point(toScene, edge.x, edge.y, -2.25));
    pillar.rotation.z = edge.side * (random() - 0.5) * 0.14;
    group.add(pillar);
  }
  for (let index = 0; index < 9; index += 1) {
    const material = basic(palette.accent, 0.2);
    const dune = new THREE.Mesh(new THREE.RingGeometry(18, 22, 32, 1, 0, Math.PI), material);
    dune.name = "decor:dune-ridge";
    dune.position.copy(point(toScene, 65 + random() * 590, 190 + random() * Math.max(120, worldHeight - 340), -2.7));
    dune.scale.set(1.8 + random(), 0.42, 1);
    group.add(dune);
    runtime.pulsing.push({ object: dune, material, phase: random() * 6, speed: 0.22, baseScale: 1, opacity: 0.21 });
  }
  const dustMaterial = basic(palette.sky, 0.24);
  for (let index = 0; index < 12; index += 1) {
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
  for (let index = 0; index < 9; index += 1) {
    const edge = edgePosition(random, worldHeight, 48);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(11 + random() * 11, 0), dimensional(palette.accent, 0.28));
    crystal.name = "decor:ice-crystal-3d";
    crystal.position.copy(point(toScene, edge.x, edge.y, -2.04));
    crystal.scale.y = 1.5 + random() * 0.6;
    crystal.rotation.z = random();
    group.add(crystal);
    runtime.swaying.push({ object: crystal, baseRotation: crystal.rotation.z, phase: random() * 6, speed: 0.18 + random() * 0.15, strength: 0.2 });
  }
  const snowMaterial = basic(palette.accent, 0.48);
  for (let index = 0; index < 22; index += 1) {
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
  for (let index = 0; index < 5; index += 1) {
    const edge = edgePosition(random, worldHeight, 50);
    const tree = new THREE.Group();
    tree.name = "decor:sakura-tree-3d";
    tree.position.copy(point(toScene, edge.x, edge.y, -2.24));
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 52, 8), dimensional(palette.boundary));
    const crownMaterial = dimensional(palette.accent, 0.84);
    for (let crown = 0; crown < 4; crown += 1) {
      const blossom = new THREE.Mesh(new THREE.IcosahedronGeometry(16 + random() * 7, 1), crownMaterial);
      blossom.scale.z = 0.36;
      blossom.position.set((crown - 1.5) * 12, 24 + Math.abs(crown - 1.5) * -4, 1);
      tree.add(blossom);
    }
    tree.add(trunk);
    group.add(tree);
    runtime.swaying.push({ object: tree, baseRotation: 0, phase: random() * 6, speed: 0.62, strength: 0.025 });
  }
  const petalMaterial = basic(new THREE.Color(palette.accent).lerp(new THREE.Color(palette.sky), 0.35), 0.66);
  for (let index = 0; index < 24; index += 1) {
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
  for (let index = 0; index < 12; index += 1) {
    const edge = edgePosition(random, worldHeight, 46);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(10 + random() * 13, 0), dimensional(palette.accent, 0.24));
    crystal.name = "decor:ancient-crystal-3d";
    crystal.position.copy(point(toScene, edge.x, edge.y, -2.06));
    crystal.scale.set(0.72, 1.7 + random(), 0.6);
    crystal.rotation.z = random() * Math.PI;
    group.add(crystal);
    runtime.swaying.push({ object: crystal, baseRotation: crystal.rotation.z, phase: random() * 6, speed: 0.22 + random() * 0.2, strength: 0.18 });
  }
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
  for (let index = 0; index < 7; index += 1) {
    const edge = edgePosition(random, worldHeight, 52);
    const island = new THREE.Group();
    island.name = "decor:floating-island-3d";
    island.position.copy(point(toScene, edge.x, edge.y, -2.3));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(18 + random() * 8, 13, 10, 7), dimensional(palette.ground));
    top.rotation.z = Math.PI / 2;
    const underside = new THREE.Mesh(new THREE.ConeGeometry(15, 30, 7), dimensional(palette.boundary));
    underside.position.y = -15;
    underside.rotation.z = Math.PI;
    island.add(top, underside);
    group.add(island);
    runtime.floating.push({ object: island, origin: island.position.clone(), phase: random() * 6, speed: 0.22 + random() * 0.18, distanceX: 3, distanceY: 9 + random() * 6, spin: 0.03 });
  }
  for (let index = 0; index < 12; index += 1) {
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
  const rootMaterial = dimensional(palette.boundary, 0.9);
  for (let index = 0; index < 8; index += 1) {
    const edge = edgePosition(random, worldHeight, 38);
    const root = new THREE.Mesh(new THREE.CylinderGeometry(8, 18 + random() * 9, 110 + random() * 80, 9), rootMaterial);
    root.name = "decor:world-tree-root-3d";
    root.position.copy(point(toScene, edge.x, edge.y, -2.28));
    root.rotation.z = edge.side * (0.72 + random() * 0.32);
    group.add(root);
  }
  const leafMaterial = dimensional(new THREE.Color(palette.ground).lerp(new THREE.Color(palette.accent), 0.18));
  for (let index = 0; index < 14; index += 1) {
    const edge = edgePosition(random, worldHeight, 45);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(18 + random() * 17, 1), leafMaterial);
    crown.name = "decor:canopy-cluster-3d";
    crown.position.copy(point(toScene, edge.x, edge.y, -2.02));
    crown.scale.z = 0.42;
    group.add(crown);
    runtime.swaying.push({ object: crown, baseRotation: random(), phase: random() * 6, speed: 0.28 + random() * 0.25, strength: 0.05 });
  }
  const glowMaterial = basic(palette.accent, 0.58);
  for (let index = 0; index < 18; index += 1) {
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
    case "wind-island": addGrassland(group, runtime, toScene, random, worldHeight, scene.palette); break;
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
