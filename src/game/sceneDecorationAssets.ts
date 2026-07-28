import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { WORLD_WIDTH } from "./constants";

export const sceneDecorationAssetUrls = {
  grassLarge: "/assets/scenes/kenney-nature/models/grass-large.glb",
  flowerRed: "/assets/scenes/kenney-nature/models/flower-red.glb",
  flowerYellow: "/assets/scenes/kenney-nature/models/flower-yellow.glb",
  flowerPurple: "/assets/scenes/kenney-nature/models/flower-purple.glb",
  bambooMature: "/assets/scenes/kenney-nature/models/bamboo-mature.glb",
  bushDetailed: "/assets/scenes/kenney-nature/models/bush-detailed.glb",
  coralBranch: "/assets/scenes/kenney-nature/models/coral-branch.glb",
  lilyLarge: "/assets/scenes/kenney-nature/models/lily-large.glb",
  canoe: "/assets/scenes/kenney-nature/models/canoe.glb",
  obsidianRockA: "/assets/scenes/kenney-nature/models/obsidian-rock-a.glb",
  obsidianRockB: "/assets/scenes/kenney-nature/models/obsidian-rock-b.glb",
  charredStump: "/assets/scenes/kenney-nature/models/charred-stump.glb",
  cactusTall: "/assets/scenes/kenney-nature/models/cactus-tall.glb",
  cactusShort: "/assets/scenes/kenney-nature/models/cactus-short.glb",
  columnDamaged: "/assets/scenes/kenney-nature/models/column-damaged.glb",
  snowPineRound: "/assets/scenes/kenney-nature/models/snow-pine-round.glb",
  snowPineTall: "/assets/scenes/kenney-nature/models/snow-pine-tall.glb",
  iceRock: "/assets/scenes/kenney-nature/models/ice-rock.glb",
  sakuraTree: "/assets/scenes/kenney-nature/models/sakura-tree.glb",
  ruinRing: "/assets/scenes/kenney-nature/models/ruin-ring.glb",
  ruinObelisk: "/assets/scenes/kenney-nature/models/ruin-obelisk.glb",
  templeColumn: "/assets/scenes/kenney-nature/models/temple-column.glb",
  floatingPlatform: "/assets/scenes/kenney-nature/models/floating-platform.glb",
  worldTree: "/assets/scenes/kenney-nature/models/world-tree.glb",
  mushroomGroup: "/assets/scenes/kenney-nature/models/mushroom-group.glb",
  hangingMoss: "/assets/scenes/kenney-nature/models/hanging-moss.glb",
} as const;

export type SceneDecorationAssetId = keyof typeof sceneDecorationAssetUrls;

export interface SceneDecorationMotion {
  kind: "static" | "sway" | "float";
  speed?: number;
  strength?: number;
  distanceX?: number;
  distanceY?: number;
  spin?: number;
}

export interface MountedSceneDecoration {
  root: THREE.Group;
  motion: SceneDecorationMotion;
}

interface DecorationPlacement {
  asset: SceneDecorationAssetId;
  type: string;
  anchor: number;
  height: number;
  colors: Record<string, THREE.ColorRepresentation>;
  motion: SceneDecorationMotion;
  offset?: [number, number];
  yaw?: number;
  pitch?: number;
  copies?: number;
  spread?: number;
  widthScale?: number;
  glowMaterials?: readonly string[];
}

type ScenePointAdapter = (x: number, y: number) => THREE.Vector3;

const grassGreen = { grass: 0x65bd4f };
const flowerStem = { grass: 0x4e9b45 };
const stoneViolet = { stone: 0x756782, stoneDark: 0x4b425e, _defaultMat: 0x5e5570 };

const scenePlacements: Record<string, readonly DecorationPlacement[]> = {
  "wind-island": [
    ...Array.from({ length: 6 }, (_, anchor): DecorationPlacement => ({
      asset: "grassLarge", type: "grass-clump", anchor, height: 60,
      colors: anchor % 2 ? { grass: 0x79c95b } : grassGreen,
      motion: { kind: "sway", speed: 1.25 + anchor * 0.06, strength: 0.045 },
      copies: 2, spread: 17, widthScale: 1.55,
    })),
    { asset: "flowerRed", type: "wildflower-red", anchor: 0, height: 48, colors: { ...flowerStem, colorRed: 0xff6f86 }, motion: { kind: "sway", speed: 1.1, strength: 0.035 }, offset: [19, 7], copies: 3, spread: 10, widthScale: 1.25 },
    { asset: "flowerYellow", type: "wildflower-yellow", anchor: 1, height: 50, colors: { ...flowerStem, colorYellow: 0xffd24f, colorWhite: 0xfff3d2 }, motion: { kind: "sway", speed: 1.04, strength: 0.035 }, offset: [-19, 8], copies: 3, spread: 10, widthScale: 1.25 },
    { asset: "flowerPurple", type: "wildflower-blue", anchor: 4, height: 48, colors: { ...flowerStem, colorPurple: 0x79a9ff }, motion: { kind: "sway", speed: 1.16, strength: 0.035 }, offset: [19, 6], copies: 3, spread: 10, widthScale: 1.25 },
    { asset: "flowerRed", type: "wildflower-pink", anchor: 5, height: 46, colors: { ...flowerStem, colorRed: 0xff8fc0 }, motion: { kind: "sway", speed: 1.08, strength: 0.035 }, offset: [-19, 6], copies: 3, spread: 10, widthScale: 1.25 },
  ],
  "bamboo-valley": [
    ...[0, 1, 4, 5].map((anchor): DecorationPlacement => ({ asset: "bambooMature", type: "bamboo-grove", anchor, height: 108, colors: { grass: anchor % 2 ? 0x5ba949 : 0x73bd52 }, motion: { kind: "sway", speed: 0.72, strength: 0.026 }, yaw: anchor % 2 ? 0.26 : -0.2 })),
    { asset: "bushDetailed", type: "bamboo-broadleaf", anchor: 2, height: 50, colors: { grass: 0x2f8150 }, motion: { kind: "sway", speed: 0.92, strength: 0.032 } },
    { asset: "bushDetailed", type: "bamboo-broadleaf", anchor: 3, height: 54, colors: { grass: 0x3d9457 }, motion: { kind: "sway", speed: 0.84, strength: 0.03 } },
  ],
  "tide-islands": [
    { asset: "coralBranch", type: "coral-orange", anchor: 0, height: 54, colors: { leafsGreen: 0xff795f }, motion: { kind: "sway", speed: 0.58, strength: 0.025 } },
    { asset: "coralBranch", type: "coral-purple", anchor: 1, height: 60, colors: { leafsGreen: 0xb777dc }, motion: { kind: "sway", speed: 0.52, strength: 0.023 }, yaw: 0.35 },
    { asset: "lilyLarge", type: "water-lily", anchor: 2, height: 47, colors: { leafsGreen: 0x50a77b, leafsDark: 0x30795f, colorRed: 0xff8aa0 }, motion: { kind: "float", speed: 0.34, distanceX: 2, distanceY: 3, spin: 0.018 }, pitch: 1.02, widthScale: 1.2 },
    { asset: "lilyLarge", type: "water-lily", anchor: 3, height: 50, colors: { leafsGreen: 0x65b68a, leafsDark: 0x357f66, colorRed: 0xffd06a }, motion: { kind: "float", speed: 0.3, distanceX: 2, distanceY: 4, spin: 0.015 }, pitch: 1.02, widthScale: 1.2 },
    { asset: "coralBranch", type: "coral-red", anchor: 4, height: 52, colors: { leafsGreen: 0xef6171 }, motion: { kind: "sway", speed: 0.62, strength: 0.025 } },
    { asset: "canoe", type: "shore-canoe", anchor: 5, height: 62, colors: { leafsFall: 0xd58b49, wood: 0x855b3c }, motion: { kind: "float", speed: 0.26, distanceX: 2, distanceY: 4, spin: 0.025 }, yaw: -0.38, pitch: 1.08, widthScale: 1.15 },
  ],
  "obsidian-wastes": [
    ...[0, 1, 4, 5].map((anchor, index): DecorationPlacement => ({
      asset: index % 2 ? "obsidianRockB" : "obsidianRockA", type: "obsidian-outcrop", anchor, height: 58 + index * 3,
      colors: { dirt: 0x251e2f, grass: 0xff642e, _defaultMat: 0x17151f }, glowMaterials: ["grass"], motion: { kind: "static" },
      yaw: index % 2 ? 0.4 : -0.3,
    })),
    { asset: "charredStump", type: "charred-stump", anchor: 2, height: 58, colors: { woodBark: 0x3b2928 }, motion: { kind: "sway", speed: 0.28, strength: 0.012 }, yaw: -0.25 },
    { asset: "charredStump", type: "charred-stump", anchor: 3, height: 64, colors: { woodBark: 0x4a3028 }, motion: { kind: "sway", speed: 0.25, strength: 0.011 }, yaw: 0.34 },
  ],
  "sandstone-plateau": [
    { asset: "cactusTall", type: "desert-cactus", anchor: 0, height: 82, colors: { leafsGreen: 0x4f8d58 }, motion: { kind: "sway", speed: 0.48, strength: 0.014 } },
    { asset: "cactusShort", type: "desert-cactus", anchor: 1, height: 63, colors: { leafsGreen: 0x659b5e }, motion: { kind: "sway", speed: 0.53, strength: 0.015 }, yaw: 0.3 },
    { asset: "cactusShort", type: "desert-cactus", anchor: 4, height: 66, colors: { leafsGreen: 0x578f54 }, motion: { kind: "sway", speed: 0.5, strength: 0.014 }, yaw: -0.28 },
    { asset: "cactusTall", type: "desert-cactus", anchor: 5, height: 78, colors: { leafsGreen: 0x6a9d5c }, motion: { kind: "sway", speed: 0.44, strength: 0.013 } },
    { asset: "columnDamaged", type: "sandstone-ruin", anchor: 2, height: 74, colors: { stoneDark: 0xb66e45, stone: 0xe0a15f }, motion: { kind: "static" }, yaw: -0.32 },
    { asset: "columnDamaged", type: "sandstone-ruin", anchor: 3, height: 80, colors: { stoneDark: 0xa9603e, stone: 0xd99456 }, motion: { kind: "static" }, yaw: 0.38 },
  ],
  "silver-snow": [
    { asset: "snowPineRound", type: "snow-pine", anchor: 0, height: 102, colors: { woodBarkDark: 0x6d5c56, leafsDark: 0xdff5f7 }, motion: { kind: "sway", speed: 0.39, strength: 0.016 } },
    { asset: "snowPineTall", type: "snow-pine", anchor: 1, height: 108, colors: { woodBarkDark: 0x675956, leafsDark: 0x84c6c5 }, motion: { kind: "sway", speed: 0.36, strength: 0.015 } },
    { asset: "snowPineTall", type: "snow-pine", anchor: 4, height: 98, colors: { woodBarkDark: 0x725e58, leafsDark: 0xe7f9fa }, motion: { kind: "sway", speed: 0.4, strength: 0.016 }, yaw: -0.22 },
    { asset: "snowPineRound", type: "snow-pine", anchor: 5, height: 105, colors: { woodBarkDark: 0x6c5a56, leafsDark: 0x72b8ba }, motion: { kind: "sway", speed: 0.34, strength: 0.014 }, yaw: 0.26 },
    { asset: "iceRock", type: "ice-outcrop", anchor: 2, height: 58, colors: { dirt: 0x6ab8cc, grass: 0xcff5f8, _defaultMat: 0x85d8e7 }, glowMaterials: ["grass", "_defaultMat"], motion: { kind: "static" } },
    { asset: "iceRock", type: "ice-outcrop", anchor: 3, height: 64, colors: { dirt: 0x5ca8c3, grass: 0xe6fbff, _defaultMat: 0x79cee2 }, glowMaterials: ["grass", "_defaultMat"], motion: { kind: "static" }, yaw: 0.45 },
  ],
  "sakura-island": [
    { asset: "sakuraTree", type: "sakura-tree", anchor: 0, height: 108, colors: { leafsGreen: 0xf38faf, woodBark: 0x78535a }, motion: { kind: "sway", speed: 0.58, strength: 0.02 }, yaw: -0.2 },
    { asset: "sakuraTree", type: "sakura-tree", anchor: 1, height: 116, colors: { leafsGreen: 0xffabc3, woodBark: 0x82545b }, motion: { kind: "sway", speed: 0.54, strength: 0.019 }, yaw: 0.34 },
    { asset: "sakuraTree", type: "sakura-tree", anchor: 5, height: 103, colors: { leafsGreen: 0xee86ad, woodBark: 0x724d55 }, motion: { kind: "sway", speed: 0.6, strength: 0.02 } },
    { asset: "ruinRing", type: "garden-stone-ring", anchor: 2, height: 54, colors: { stone: 0xaab4aa, stoneDark: 0x6f7d77 }, motion: { kind: "static" }, yaw: -0.28 },
    { asset: "ruinRing", type: "garden-stone-ring", anchor: 3, height: 58, colors: { stone: 0xb8bcae, stoneDark: 0x78817c }, motion: { kind: "static" }, yaw: 0.36 },
    { asset: "flowerPurple", type: "sakura-ground-flower", anchor: 4, height: 42, colors: { grass: 0x5b9a54, colorPurple: 0xe18bb6 }, motion: { kind: "sway", speed: 0.9, strength: 0.03 } },
  ],
  "fallen-realm": [
    { asset: "ruinObelisk", type: "rune-obelisk", anchor: 0, height: 88, colors: stoneViolet, glowMaterials: ["stone"], motion: { kind: "float", speed: 0.2, distanceX: 1, distanceY: 4, spin: 0.008 }, yaw: -0.24 },
    { asset: "ruinObelisk", type: "rune-obelisk", anchor: 1, height: 96, colors: { stone: 0x9576b5, stoneDark: 0x4b405c }, glowMaterials: ["stone"], motion: { kind: "float", speed: 0.18, distanceX: 1, distanceY: 5, spin: 0.008 }, yaw: 0.3 },
    { asset: "ruinRing", type: "energy-ring-relic", anchor: 2, height: 61, colors: { stone: 0x78d9d1, stoneDark: 0x514b68 }, glowMaterials: ["stone"], motion: { kind: "float", speed: 0.24, distanceX: 1, distanceY: 3, spin: 0.01 } },
    { asset: "ruinRing", type: "energy-ring-relic", anchor: 3, height: 66, colors: { stone: 0xb091d1, stoneDark: 0x4f4862 }, glowMaterials: ["stone"], motion: { kind: "float", speed: 0.22, distanceX: 1, distanceY: 4, spin: 0.01 }, yaw: 0.42 },
    { asset: "columnDamaged", type: "fallen-column", anchor: 4, height: 72, colors: stoneViolet, motion: { kind: "static" }, yaw: -0.4 },
    { asset: "columnDamaged", type: "fallen-column", anchor: 5, height: 77, colors: { stone: 0x88799a, stoneDark: 0x4a435b }, motion: { kind: "static" }, yaw: 0.34 },
  ],
  "sunshine-realm": [
    { asset: "floatingPlatform", type: "floating-garden", anchor: 0, height: 64, colors: { dirt: 0x8e704e, grass: 0x78bd63 }, motion: { kind: "float", speed: 0.22, distanceX: 2, distanceY: 8, spin: 0.01 }, yaw: -0.24 },
    { asset: "floatingPlatform", type: "floating-garden", anchor: 1, height: 69, colors: { dirt: 0x9b7851, grass: 0x8ac96b }, motion: { kind: "float", speed: 0.2, distanceX: 2, distanceY: 9, spin: 0.01 }, yaw: 0.3 },
    { asset: "templeColumn", type: "sun-temple-column", anchor: 2, height: 84, colors: { stone: 0xf4e7bd, stoneDark: 0xc8a968, _defaultMat: 0xe9bb51 }, glowMaterials: ["_defaultMat"], motion: { kind: "float", speed: 0.16, distanceX: 1, distanceY: 4, spin: 0.006 } },
    { asset: "templeColumn", type: "sun-temple-column", anchor: 3, height: 88, colors: { stone: 0xffefc8, stoneDark: 0xc19d5b, _defaultMat: 0xf2c65c }, glowMaterials: ["_defaultMat"], motion: { kind: "float", speed: 0.15, distanceX: 1, distanceY: 5, spin: 0.006 }, yaw: 0.4 },
    { asset: "flowerYellow", type: "sun-flower", anchor: 4, height: 43, colors: { grass: 0x74aa58, colorYellow: 0xffcf51, colorWhite: 0xfff4cc }, glowMaterials: ["colorYellow"], motion: { kind: "sway", speed: 0.8, strength: 0.025 } },
    { asset: "flowerYellow", type: "sun-flower", anchor: 5, height: 46, colors: { grass: 0x82b65f, colorYellow: 0xffda68, colorWhite: 0xfff8dc }, glowMaterials: ["colorYellow"], motion: { kind: "sway", speed: 0.76, strength: 0.024 } },
  ],
  "world-tree": [
    { asset: "worldTree", type: "world-tree-root", anchor: 0, height: 132, colors: { leafsGreen: 0x4caf69, woodBark: 0x6c4b35, _defaultMat: 0x3c8257 }, motion: { kind: "sway", speed: 0.31, strength: 0.016 }, yaw: -0.34 },
    { asset: "worldTree", type: "world-tree-root", anchor: 1, height: 140, colors: { leafsGreen: 0x62ba71, woodBark: 0x745039, _defaultMat: 0x438f5e }, motion: { kind: "sway", speed: 0.29, strength: 0.015 }, yaw: 0.38 },
    { asset: "worldTree", type: "world-tree-root", anchor: 5, height: 126, colors: { leafsGreen: 0x3e9b65, woodBark: 0x65452f, _defaultMat: 0x397c56 }, motion: { kind: "sway", speed: 0.33, strength: 0.016 }, yaw: 0.18 },
    { asset: "mushroomGroup", type: "glow-mushrooms", anchor: 2, height: 38, colors: { _defaultMat: 0xf2dfc3, colorRed: 0x69d8c3 }, glowMaterials: ["colorRed"], motion: { kind: "sway", speed: 0.55, strength: 0.022 } },
    { asset: "mushroomGroup", type: "glow-mushrooms", anchor: 3, height: 42, colors: { _defaultMat: 0xefe2ca, colorRed: 0xf184ae }, glowMaterials: ["colorRed"], motion: { kind: "sway", speed: 0.52, strength: 0.021 } },
    { asset: "mushroomGroup", type: "glow-mushrooms", anchor: 4, height: 36, colors: { _defaultMat: 0xf4e4ca, colorRed: 0x7acbff }, glowMaterials: ["colorRed"], motion: { kind: "sway", speed: 0.58, strength: 0.022 }, offset: [22, 3] },
    { asset: "hangingMoss", type: "hanging-vine", anchor: 0, height: 64, colors: { grass: 0x54a86d }, motion: { kind: "sway", speed: 0.42, strength: 0.035 }, offset: [28, -10] },
    { asset: "hangingMoss", type: "hanging-vine", anchor: 1, height: 68, colors: { grass: 0x66b87b }, motion: { kind: "sway", speed: 0.39, strength: 0.034 }, offset: [-28, -8] },
  ],
};

const loader = new GLTFLoader();
const sourceModels = new Map<SceneDecorationAssetId, Promise<THREE.Group>>();

function loadSourceModel(asset: SceneDecorationAssetId) {
  const cached = sourceModels.get(asset);
  if (cached) return cached;
  const promise = loader.loadAsync(sceneDecorationAssetUrls[asset]).then((gltf) => gltf.scene);
  sourceModels.set(asset, promise);
  return promise;
}

function materialFor(source: THREE.Material, placement: DecorationPlacement) {
  const color = placement.colors[source.name] ?? placement.colors._defaultMat ?? 0xffffff;
  const glows = placement.glowMaterials?.includes(source.name) ?? false;
  return new THREE.MeshStandardMaterial({
    name: source.name,
    color,
    roughness: glows ? 0.48 : 0.78,
    metalness: glows ? 0.08 : 0.02,
    flatShading: true,
    emissive: color,
    emissiveIntensity: glows ? 0.32 : 0.1,
  });
}

function cloneForScene(source: THREE.Group, placement: DecorationPlacement) {
  const clone = source.clone(true);
  clone.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry = object.geometry.clone();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const replacements = materials.map((material) => materialFor(material, placement));
    object.material = Array.isArray(object.material) ? replacements : replacements[0];
  });
  return clone;
}

function normalizeModel(model: THREE.Group, targetHeight: number, widthScale = 1) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(size.y, 0.001);
  model.scale.setScalar(scale);
  model.scale.x *= widthScale;
  box.setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
}

function disposeDetachedModel(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => material.dispose());
  });
}

function anchors(random: () => number, worldHeight: number) {
  const jitter = () => (random() - 0.5) * 14;
  return [
    { x: 120 + jitter(), y: 258 + jitter(), side: -1 },
    { x: WORLD_WIDTH - 120 + jitter(), y: 286 + jitter(), side: 1 },
    { x: 124 + jitter(), y: Math.max(410, worldHeight * 0.53) + jitter(), side: -1 },
    { x: WORLD_WIDTH - 124 + jitter(), y: Math.max(440, worldHeight * 0.58) + jitter(), side: 1 },
    { x: 126 + jitter(), y: worldHeight - 108 + jitter(), side: -1 },
    { x: WORLD_WIDTH - 126 + jitter(), y: worldHeight - 118 + jitter(), side: 1 },
  ] as const;
}

export function mountSceneDecorationModels(
  sceneId: string,
  parent: THREE.Group,
  toScene: ScenePointAdapter,
  worldHeight: number,
  random: () => number,
) {
  const sceneAnchors = anchors(random, worldHeight);
  const mounted: MountedSceneDecoration[] = [];
  const tasks: Promise<void>[] = [];

  for (const placement of scenePlacements[sceneId] ?? scenePlacements["world-tree"]) {
    const anchor = sceneAnchors[placement.anchor];
    const offset = placement.offset ?? [0, 0];
    const root = new THREE.Group();
    root.name = `decor:model:${placement.type}`;
    root.userData.modelType = placement.type;
    root.userData.assetUrl = sceneDecorationAssetUrls[placement.asset];
    root.userData.assetState = "loading";
    root.userData.anchorSide = anchor.side;
    root.position.copy(toScene(anchor.x + offset[0], anchor.y + offset[1]));
    root.position.z = -2.08;
    root.rotation.y = placement.yaw ?? anchor.side * 0.18;
    parent.add(root);
    mounted.push({ root, motion: placement.motion });

    if (typeof window === "undefined") continue;
    const task = loadSourceModel(placement.asset).then((source) => {
      const models = Array.from({ length: placement.copies ?? 1 }, (_, index) => {
        const model = cloneForScene(source, placement);
        model.rotation.x = placement.pitch ?? 0;
        normalizeModel(model, placement.height, placement.widthScale);
        const center = ((placement.copies ?? 1) - 1) / 2;
        model.position.x += (index - center) * (placement.spread ?? 0);
        model.rotation.y = (index - center) * 0.24;
        return model;
      });
      if (parent.userData.resourcesDisposed) {
        models.forEach(disposeDetachedModel);
        return;
      }
      root.add(...models);
      root.userData.assetState = "ready";
    }).catch((error: unknown) => {
      root.userData.assetState = "error";
      console.warn(`Scene decoration failed to load: ${sceneDecorationAssetUrls[placement.asset]}`, error);
    });
    tasks.push(task);
  }

  parent.userData.decorationReady = Promise.all(tasks).then(() => undefined);
  return mounted;
}

export async function preloadSceneDecorationModels() {
  if (typeof window === "undefined") return;
  await Promise.all((Object.keys(sceneDecorationAssetUrls) as SceneDecorationAssetId[]).map(loadSourceModel));
}

export function sceneDecorationPlacements(sceneId: string) {
  return scenePlacements[sceneId] ?? [];
}
