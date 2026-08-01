import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export const sceneDecorationAssetUrls = {
  meadowGrass: "/assets/scenes/kenney-nature/models/meadow-grass.glb",
  flowerRed: "/assets/scenes/kenney-nature/models/flower-red.glb",
  flowerYellow: "/assets/scenes/kenney-nature/models/flower-yellow.glb",
  flowerPurple: "/assets/scenes/kenney-nature/models/flower-purple.glb",
  roundStone: "/assets/scenes/kenney-nature/models/round-stone.glb",
  bambooMature: "/assets/scenes/kenney-nature/models/bamboo-mature.glb",
  bambooShoot: "/assets/scenes/kenney-nature/models/bamboo-shoot.glb",
  broadleafBush: "/assets/scenes/kenney-nature/models/broadleaf-bush.glb",
  fallenLog: "/assets/scenes/kenney-nature/models/fallen-log.glb",
  sandbar: "/assets/scenes/kenney-nature/models/sandbar.glb",
  stylizedCoral: "/assets/scenes/quaternius-stylized-nature/models/coral-branch.glb",
  stylizedRockAngular: "/assets/scenes/quaternius-stylized-nature/models/rock-angular.glb",
  stylizedRockRounded: "/assets/scenes/quaternius-stylized-nature/models/rock-rounded.glb",
  lilyLarge: "/assets/scenes/kenney-nature/models/lily-large.glb",
  canoe: "/assets/scenes/kenney-nature/models/canoe.glb",
  canoePaddle: "/assets/scenes/kenney-nature/models/canoe-paddle.glb",
  volcanoRockLarge: "/assets/scenes/kenney-nature/models/volcano-rock-large.glb",
  obsidianRockA: "/assets/scenes/kenney-nature/models/obsidian-rock-a.glb",
  obsidianRockB: "/assets/scenes/kenney-nature/models/obsidian-rock-b.glb",
  basaltSpireA: "/assets/scenes/kenney-nature/models/basalt-spire-a.glb",
  basaltSpireB: "/assets/scenes/kenney-nature/models/basalt-spire-b.glb",
  charredStump: "/assets/scenes/kenney-nature/models/charred-stump.glb",
  cactusTall: "/assets/scenes/kenney-nature/models/cactus-tall.glb",
  cactusShort: "/assets/scenes/kenney-nature/models/cactus-short.glb",
  columnDamaged: "/assets/scenes/kenney-nature/models/column-damaged.glb",
  statueHead: "/assets/scenes/kenney-nature/models/statue-head.glb",
  snowPineRound: "/assets/scenes/kenney-nature/models/snow-pine-round.glb",
  snowPineTall: "/assets/scenes/kenney-nature/models/snow-pine-tall.glb",
  snowRock: "/assets/scenes/kenney-nature/models/snow-rock.glb",
  sakuraTree: "/assets/scenes/kenney-nature/models/sakura-tree.glb",
  steppingStones: "/assets/scenes/kenney-nature/models/stepping-stones.glb",
  lanternCap: "/assets/scenes/kenney-nature/models/lantern-cap.glb",
  ruinCrossbeam: "/assets/scenes/kenney-nature/models/ruin-crossbeam.glb",
  templeColumn: "/assets/scenes/kenney-nature/models/temple-column.glb",
  floatingPlatform: "/assets/scenes/kenney-nature/models/floating-platform.glb",
  worldRootWide: "/assets/scenes/kenney-nature/models/world-root-wide.glb",
  worldStump: "/assets/scenes/kenney-nature/models/world-stump.glb",
  worldLog: "/assets/scenes/kenney-nature/models/world-log.glb",
  mushroomGroup: "/assets/scenes/kenney-nature/models/mushroom-group.glb",
  hangingMoss: "/assets/scenes/kenney-nature/models/hanging-moss.glb",
} as const;

export type SceneDecorationAssetId = keyof typeof sceneDecorationAssetUrls;
export type SceneDecorationCluster = "left" | "right";
export type SceneDecorationSlot = "back" | "main" | "accent" | "foreground";

export interface SceneDecorationMotion {
  kind: "static" | "sway" | "float" | "glow";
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

export interface DecorationPlacement {
  asset: SceneDecorationAssetId;
  type: string;
  label: string;
  cluster: SceneDecorationCluster;
  slot: SceneDecorationSlot;
  targetHeight: number;
  materials: Record<string, THREE.ColorRepresentation>;
  motion: SceneDecorationMotion;
  offset?: readonly [number, number];
  layoutId?: string;
  yaw?: number;
  pitch?: number;
  roll?: number;
  glowMaterials?: readonly string[];
  contactShadow?: boolean;
}

export interface DecorationZone {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export const DECORATION_ROOT_Z = -2.4;
export const DECORATION_MAX_DEPTH = 2;

type ScenePointAdapter = (x: number, y: number) => THREE.Vector3;

const grass = { grass: 0x65b956 };
const flowerStem = { grass: 0x438d43 };
const warmStone = { stone: 0xd39a5c, stoneDark: 0x9d603d, _defaultMat: 0xc8864d };
const violetStone = { stone: 0x756782, stoneDark: 0x4b425e, _defaultMat: 0x5e5570 };
const snowPine = { woodBarkDark: 0x665855, leafsDark: 0x77aaa7, _defaultMat: 0x77aaa7 };

const sway = (speed: number, strength: number): SceneDecorationMotion => ({ kind: "sway", speed, strength });
const floating = (speed: number, distanceY: number, spin = 0.01): SceneDecorationMotion => ({ kind: "float", speed, distanceX: 1.5, distanceY, spin });
const glow = (speed: number, strength = 0.22): SceneDecorationMotion => ({ kind: "glow", speed, strength });
const still: SceneDecorationMotion = { kind: "static" };

const scenePlacements: Record<string, readonly DecorationPlacement[]> = {
  "wind-island": [
    { asset: "meadowGrass", type: "broad-grass", label: "宽叶草丛", cluster: "left", slot: "main", targetHeight: 62, materials: grass, motion: sway(1.2, 0.035), contactShadow: true },
    { asset: "meadowGrass", type: "broad-grass", label: "宽叶草丛", cluster: "left", slot: "accent", targetHeight: 48, materials: { grass: 0x82ca5f }, motion: sway(1.38, 0.04) },
    { asset: "flowerYellow", type: "wildflower-yellow", label: "黄色野花", cluster: "left", slot: "foreground", targetHeight: 52, materials: { ...flowerStem, colorYellow: 0xffcf4f, colorWhite: 0xfff1ca, _defaultMat: 0xffcf4f }, motion: sway(1.04, 0.032) },
    { asset: "flowerRed", type: "wildflower-red", label: "红色野花", cluster: "left", slot: "accent", targetHeight: 50, materials: { ...flowerStem, colorRed: 0xff6f7e, _defaultMat: 0xff6f7e }, motion: sway(1.12, 0.034) },
    { asset: "roundStone", type: "meadow-stone", label: "浅灰圆石", cluster: "left", slot: "back", targetHeight: 36, materials: { stone: 0xb8c3ac, _defaultMat: 0xb8c3ac }, motion: still, pitch: 0.88, contactShadow: true },
    { asset: "meadowGrass", type: "broad-grass", label: "宽叶草丛", cluster: "right", slot: "main", targetHeight: 58, materials: { grass: 0x68b84e }, motion: sway(1.31, 0.038), contactShadow: true },
    { asset: "meadowGrass", type: "broad-grass", label: "宽叶草丛", cluster: "right", slot: "accent", targetHeight: 46, materials: { grass: 0x8bcf64 }, motion: sway(1.46, 0.04) },
    { asset: "flowerPurple", type: "wildflower-blue", label: "蓝紫野花", cluster: "right", slot: "foreground", targetHeight: 54, materials: { ...flowerStem, colorPurple: 0x7ca8ff, _defaultMat: 0x7ca8ff }, motion: sway(1.08, 0.032) },
    { asset: "flowerRed", type: "wildflower-pink", label: "粉色野花", cluster: "right", slot: "accent", targetHeight: 48, materials: { ...flowerStem, colorRed: 0xff91bb, _defaultMat: 0xff91bb }, motion: sway(1.18, 0.034) },
    { asset: "roundStone", type: "meadow-stone", label: "浅灰圆石", cluster: "right", slot: "back", targetHeight: 34, materials: { stone: 0xc1c9b3, _defaultMat: 0xc1c9b3 }, motion: still, pitch: 0.88, contactShadow: true },
  ],
  "bamboo-valley": [
    { asset: "bambooMature", type: "mature-bamboo", label: "成熟竹丛", cluster: "left", slot: "main", targetHeight: 175, materials: { grass: 0x69b34c, _defaultMat: 0x69b34c }, motion: sway(0.68, 0.02), yaw: -0.24, contactShadow: true },
    { asset: "bambooShoot", type: "bamboo-shoots", label: "竹笋", cluster: "left", slot: "accent", targetHeight: 78, materials: { grass: 0x8ec95b, _defaultMat: 0x8ec95b }, motion: sway(0.92, 0.024), offset: [-2, 0] },
    { asset: "roundStone", type: "mossy-stream-stone", label: "覆苔溪石", cluster: "left", slot: "foreground", targetHeight: 48, materials: { stone: 0x748f72, _defaultMat: 0x748f72 }, motion: still, pitch: 0.92, offset: [8, -2], contactShadow: true },
    { asset: "bambooMature", type: "mature-bamboo", label: "成熟竹丛", cluster: "right", slot: "main", targetHeight: 168, materials: { grass: 0x58a645, _defaultMat: 0x58a645 }, motion: sway(0.74, 0.022), yaw: 0.28, contactShadow: true },
    { asset: "bambooShoot", type: "young-bamboo", label: "新生竹笋", cluster: "right", slot: "accent", targetHeight: 82, materials: { grass: 0x91c85f, _defaultMat: 0x91c85f }, motion: sway(0.88, 0.024), contactShadow: true },
    { asset: "fallenLog", type: "fallen-bamboo", label: "倒伏竹节", cluster: "right", slot: "foreground", targetHeight: 70, materials: { woodBark: 0x70a951, woodInner: 0xd7df88, _defaultMat: 0x70a951 }, motion: still, pitch: 1.08, yaw: -0.52, contactShadow: true },
  ],
  "tide-islands": [
    { asset: "sandbar", type: "shore-sandbar", label: "浅色沙洲", cluster: "left", slot: "back", targetHeight: 78, materials: { woodInner: 0xe4c887, _defaultMat: 0xe4c887 }, motion: floating(0.22, 3), pitch: 1.04, offset: [4, -4], contactShadow: true },
    { asset: "stylizedCoral", type: "coral-orange", label: "橙色枝状珊瑚", cluster: "left", slot: "main", targetHeight: 122, materials: { NormalTree_Bark: 0xff715d, _defaultMat: 0xff715d }, motion: sway(0.54, 0.018), yaw: -0.24 },
    { asset: "stylizedCoral", type: "coral-pink", label: "粉色枝状珊瑚", cluster: "left", slot: "accent", targetHeight: 82, materials: { NormalTree_Bark: 0xff8fb3, _defaultMat: 0xff8fb3 }, motion: sway(0.61, 0.02), yaw: 0.38, offset: [-8, 0] },
    { asset: "lilyLarge", type: "water-lily-small", label: "小睡莲", cluster: "left", slot: "foreground", targetHeight: 45, materials: { leafsGreen: 0x4c9d72, leafsDark: 0x2f715b, colorRed: 0xffb2c1, _defaultMat: 0x4c9d72 }, motion: floating(0.3, 3, 0.014), pitch: 1.02, offset: [2, -4] },
    { asset: "canoe", type: "wooden-canoe", label: "木制独木舟", cluster: "right", slot: "main", targetHeight: 82, materials: { leafsFall: 0xc98342, wood: 0x875536, _defaultMat: 0x875536 }, motion: floating(0.24, 4, 0.018), pitch: 1.05, yaw: -0.38, contactShadow: true },
    { asset: "canoePaddle", type: "canoe-paddle", label: "船桨", cluster: "right", slot: "foreground", targetHeight: 42, materials: { wood: 0x9a633c, _defaultMat: 0x9a633c }, motion: floating(0.24, 4, 0.018), pitch: 1.05, yaw: 0.62, offset: [-10, -6] },
    { asset: "lilyLarge", type: "water-lily-large", label: "大睡莲", cluster: "right", slot: "accent", targetHeight: 54, materials: { leafsGreen: 0x59aa79, leafsDark: 0x34715c, colorRed: 0xffd26d, _defaultMat: 0x59aa79 }, motion: floating(0.28, 4, 0.015), pitch: 1.02, offset: [8, -2] },
    { asset: "stylizedCoral", type: "coral-purple", label: "紫色枝状珊瑚", cluster: "right", slot: "back", targetHeight: 88, materials: { NormalTree_Bark: 0xbb78dc, _defaultMat: 0xbb78dc }, motion: sway(0.57, 0.018), yaw: 0.32, offset: [-2, 0] },
  ],
  "obsidian-wastes": [
    { asset: "stylizedRockAngular", type: "lava-boulder-large", label: "大型黑曜岩", cluster: "left", slot: "main", targetHeight: 138, materials: { Rock: 0x795462, _defaultMat: 0x795462 }, glowMaterials: ["Rock"], motion: glow(0.72, 0.14), yaw: -0.3, contactShadow: true },
    { asset: "stylizedRockRounded", type: "obsidian-shard", label: "裂纹黑曜岩", cluster: "left", slot: "accent", targetHeight: 94, materials: { Rock: 0x8d5661, _defaultMat: 0x8d5661 }, glowMaterials: ["Rock"], motion: glow(0.84, 0.16), yaw: 0.42 },
    { asset: "charredStump", type: "charred-stump", label: "焦黑树桩", cluster: "left", slot: "foreground", targetHeight: 68, materials: { woodBark: 0x3a2828, woodInner: 0x694135, _defaultMat: 0x3a2828 }, motion: still, yaw: -0.22, contactShadow: true },
    { asset: "stylizedRockAngular", type: "lava-boulder-large", label: "大型黑曜岩", cluster: "right", slot: "main", targetHeight: 154, materials: { Rock: 0x80505d, _defaultMat: 0x80505d }, glowMaterials: ["Rock"], motion: glow(0.68, 0.16), yaw: 0.34, contactShadow: true },
    { asset: "stylizedRockRounded", type: "basalt-spire-tall", label: "高玄武岩柱", cluster: "right", slot: "accent", targetHeight: 116, materials: { Rock: 0x625762, _defaultMat: 0x625762 }, motion: still, yaw: -0.22 },
    { asset: "stylizedRockRounded", type: "basalt-spire-short", label: "矮玄武岩柱", cluster: "right", slot: "foreground", targetHeight: 82, materials: { Rock: 0x765b62, _defaultMat: 0x765b62 }, motion: still, yaw: 0.28, offset: [-8, -2] },
  ],
  "sandstone-plateau": [
    { asset: "cactusTall", type: "cactus-tall", label: "高仙人掌", cluster: "left", slot: "main", targetHeight: 150, materials: { leafsGreen: 0x4e8b59, _defaultMat: 0x4e8b59 }, motion: sway(0.46, 0.012), yaw: -0.18, contactShadow: true },
    { asset: "cactusShort", type: "cactus-short", label: "短仙人掌", cluster: "left", slot: "accent", targetHeight: 92, materials: { leafsGreen: 0x64975e, _defaultMat: 0x64975e }, motion: sway(0.52, 0.014), yaw: 0.31 },
    { asset: "roundStone", type: "wind-rock", label: "风蚀石", cluster: "left", slot: "foreground", targetHeight: 44, materials: { stone: 0xb87348, _defaultMat: 0xb87348 }, motion: still, pitch: 0.9, offset: [-12, 0] },
    { asset: "volcanoRockLarge", type: "wind-rock-large", label: "大型风蚀石", cluster: "left", slot: "back", targetHeight: 66, materials: { dirt: 0x9f643f, grass: 0xc48956, _defaultMat: 0x9f643f }, motion: still, pitch: 0.82, yaw: 0.4, offset: [14, 0], contactShadow: true },
    { asset: "columnDamaged", type: "buried-column", label: "半埋破损石柱", cluster: "right", slot: "main", targetHeight: 142, materials: warmStone, motion: still, yaw: 0.26, contactShadow: true },
    { asset: "statueHead", type: "sandstone-head", label: "砂岩雕像头", cluster: "right", slot: "accent", targetHeight: 82, materials: warmStone, motion: still, pitch: 0.42, yaw: -0.35, offset: [-4, 0], contactShadow: true },
    { asset: "cactusShort", type: "cactus-short", label: "短仙人掌", cluster: "right", slot: "foreground", targetHeight: 86, materials: { leafsGreen: 0x5b8d56, _defaultMat: 0x5b8d56 }, motion: sway(0.5, 0.013), yaw: -0.28, offset: [4, 0] },
  ],
  "silver-snow": [
    { asset: "snowPineRound", type: "snow-pine-round", label: "圆冠雪松", cluster: "left", slot: "main", targetHeight: 184, materials: snowPine, motion: sway(0.36, 0.013), yaw: -0.18, contactShadow: true },
    { asset: "basaltSpireA", type: "ice-crystal-blue", label: "蓝白冰晶", cluster: "left", slot: "accent", targetHeight: 96, materials: { dirt: 0x71bad2, grass: 0xd7f8ff, _defaultMat: 0x8dd9e8 }, glowMaterials: ["grass", "_defaultMat"], motion: glow(0.34, 0.1), yaw: 0.34 },
    { asset: "snowRock", type: "snow-covered-rock", label: "覆雪岩石", cluster: "left", slot: "foreground", targetHeight: 50, materials: { stone: 0xdceff0, _defaultMat: 0xdceff0 }, motion: still, pitch: 0.9, offset: [4, 0], contactShadow: true },
    { asset: "snowPineTall", type: "snow-pine-tall", label: "高雪松", cluster: "right", slot: "main", targetHeight: 184, materials: { woodBarkDark: 0x625653, leafsDark: 0x679b98, _defaultMat: 0x679b98 }, motion: sway(0.39, 0.014), yaw: 0.2, contactShadow: true },
    { asset: "basaltSpireA", type: "ice-crystal-tall", label: "高冰晶", cluster: "right", slot: "accent", targetHeight: 112, materials: { dirt: 0x68afc9, grass: 0xebfbff, _defaultMat: 0x91deec }, glowMaterials: ["grass", "_defaultMat"], motion: glow(0.31, 0.1), yaw: -0.25 },
    { asset: "basaltSpireB", type: "ice-crystal-short", label: "矮冰晶", cluster: "right", slot: "foreground", targetHeight: 76, materials: { dirt: 0x5da4bf, grass: 0xc9f2f8, _defaultMat: 0x7ccfdf }, glowMaterials: ["grass", "_defaultMat"], motion: glow(0.38, 0.1), yaw: 0.38, offset: [-8, 0] },
  ],
  "sakura-island": [
    { asset: "sakuraTree", type: "sakura-tree-medium", label: "中型樱花树", cluster: "left", slot: "main", targetHeight: 188, materials: { leafsGreen: 0xf493b2, woodBark: 0x7d5459, _defaultMat: 0xf493b2 }, motion: sway(0.52, 0.015), yaw: -0.2, contactShadow: true },
    { asset: "templeColumn", type: "stone-lantern-base", label: "石灯笼柱身", cluster: "left", slot: "accent", targetHeight: 76, materials: { stone: 0xabb4a7, stoneDark: 0x69766f, _defaultMat: 0xd8b66c }, motion: still, yaw: 0.2, contactShadow: true, layoutId: "stone-lantern" },
    { asset: "lanternCap", type: "stone-lantern-cap", label: "石灯笼顶", cluster: "left", slot: "accent", targetHeight: 38, materials: { wood: 0x9daaa1, woodBarkDark: 0x667169, _defaultMat: 0x9daaa1 }, motion: glow(0.28, 0.08), pitch: 0.12, offset: [0, -66], layoutId: "stone-lantern" },
    { asset: "flowerRed", type: "sakura-ground-flower", label: "粉白地花", cluster: "left", slot: "foreground", targetHeight: 48, materials: { ...flowerStem, colorRed: 0xffa5bc, _defaultMat: 0xffa5bc }, motion: sway(0.82, 0.024), offset: [-14, 0] },
    { asset: "flowerPurple", type: "sakura-ground-flower", label: "粉白地花", cluster: "left", slot: "foreground", targetHeight: 44, materials: { ...flowerStem, colorPurple: 0xf4d4de, _defaultMat: 0xf4d4de }, motion: sway(0.88, 0.024), offset: [18, 1] },
    { asset: "sakuraTree", type: "sakura-tree-small", label: "小型樱花树", cluster: "right", slot: "main", targetHeight: 164, materials: { leafsGreen: 0xffabc4, woodBark: 0x765156, _defaultMat: 0xffabc4 }, motion: sway(0.58, 0.016), yaw: 0.3, contactShadow: true },
    { asset: "roundStone", type: "garden-stepping-stone", label: "弧形庭园踏步石", cluster: "right", slot: "foreground", targetHeight: 28, materials: { stone: 0xa8b0a5, _defaultMat: 0xa8b0a5 }, motion: still, pitch: 1.04, offset: [-26, 0] },
    { asset: "roundStone", type: "garden-stepping-stone", label: "弧形庭园踏步石", cluster: "right", slot: "foreground", targetHeight: 24, materials: { stone: 0xb4baad, _defaultMat: 0xb4baad }, motion: still, pitch: 1.04, yaw: 0.35, offset: [8, -8] },
    { asset: "roundStone", type: "garden-stepping-stone", label: "弧形庭园踏步石", cluster: "right", slot: "accent", targetHeight: 22, materials: { stone: 0x9fa9a2, _defaultMat: 0x9fa9a2 }, motion: still, pitch: 1.04, yaw: -0.25, offset: [-8, 4] },
    { asset: "broadleafBush", type: "flowering-bush", label: "花灌木", cluster: "right", slot: "accent", targetHeight: 72, materials: { grass: 0x579058, _defaultMat: 0x579058 }, motion: sway(0.76, 0.023), offset: [16, 0], contactShadow: true },
  ],
  "fallen-realm": [
    { asset: "columnDamaged", type: "broken-arch-column", label: "破损拱门立柱", cluster: "left", slot: "main", targetHeight: 132, materials: violetStone, motion: still, offset: [-38, 0], yaw: -0.12, contactShadow: true, layoutId: "broken-arch" },
    { asset: "columnDamaged", type: "broken-arch-column", label: "破损拱门立柱", cluster: "left", slot: "main", targetHeight: 118, materials: { stone: 0x82718f, stoneDark: 0x51485e, _defaultMat: 0x6b6079 }, motion: still, offset: [38, 0], yaw: 0.16, contactShadow: true, layoutId: "broken-arch" },
    { asset: "ruinCrossbeam", type: "broken-arch-beam", label: "破损拱门横梁", cluster: "left", slot: "main", targetHeight: 34, materials: { stone: 0x806d91, stoneDark: 0x4c4359, _defaultMat: 0x665971 }, motion: still, pitch: 1.0, offset: [0, -108], layoutId: "broken-arch" },
    { asset: "basaltSpireA", type: "cyan-crystal", label: "青色晶簇", cluster: "left", slot: "accent", targetHeight: 82, materials: { dirt: 0x3f4056, grass: 0x76e0d5, _defaultMat: 0x54bcb9 }, glowMaterials: ["grass", "_defaultMat"], motion: glow(0.45, 0.2), yaw: 0.28 },
    { asset: "roundStone", type: "broken-foundation", label: "断裂基石", cluster: "left", slot: "foreground", targetHeight: 42, materials: { stone: 0x5f586e, _defaultMat: 0x5f586e }, motion: still, pitch: 0.92, offset: [-18, 0] },
    { asset: "columnDamaged", type: "fallen-column", label: "倒伏遗迹柱", cluster: "right", slot: "main", targetHeight: 72, materials: violetStone, motion: still, pitch: 1.08, yaw: -0.62, contactShadow: true },
    { asset: "basaltSpireA", type: "purple-crystal", label: "紫色晶簇", cluster: "right", slot: "accent", targetHeight: 88, materials: { dirt: 0x463b55, grass: 0xc18be3, _defaultMat: 0x9b68bd }, glowMaterials: ["grass", "_defaultMat"], motion: glow(0.5, 0.22), yaw: -0.3 },
    { asset: "steppingStones", type: "rune-platform", label: "刻纹石台", cluster: "right", slot: "foreground", targetHeight: 46, materials: { stone: 0x756983, stoneDark: 0x4b4358, _defaultMat: 0x655a73 }, motion: glow(0.38, 0.12), pitch: 1.02, offset: [8, 0], contactShadow: true },
  ],
  "sunshine-realm": [
    { asset: "floatingPlatform", type: "floating-grass-platform", label: "浮空草台", cluster: "left", slot: "main", targetHeight: 94, materials: { dirt: 0x8f704b, grass: 0x78bd62, _defaultMat: 0x78bd62 }, motion: floating(0.2, 5, 0.008), pitch: 0.88, yaw: -0.24, contactShadow: true },
    { asset: "templeColumn", type: "sun-temple-column", label: "奶油白神殿柱", cluster: "left", slot: "accent", targetHeight: 128, materials: { stone: 0xf3e6bd, stoneDark: 0xc7a765, _defaultMat: 0xe8ba4f }, glowMaterials: ["_defaultMat"], motion: floating(0.18, 4, 0.006), yaw: 0.18 },
    { asset: "flowerYellow", type: "golden-flower", label: "金色花", cluster: "left", slot: "foreground", targetHeight: 48, materials: { grass: 0x70a555, colorYellow: 0xffd052, colorWhite: 0xfff0be, _defaultMat: 0xffd052 }, glowMaterials: ["colorYellow"], motion: sway(0.78, 0.022), offset: [-12, 0] },
    { asset: "flowerRed", type: "golden-flower", label: "金色花", cluster: "left", slot: "foreground", targetHeight: 44, materials: { grass: 0x79ac59, colorRed: 0xffdf72, _defaultMat: 0xffdf72 }, glowMaterials: ["colorRed"], motion: sway(0.84, 0.022), offset: [18, 1] },
    { asset: "floatingPlatform", type: "floating-grass-platform-small", label: "小型浮空草台", cluster: "right", slot: "main", targetHeight: 84, materials: { dirt: 0x9b7850, grass: 0x8bc967, _defaultMat: 0x8bc967 }, motion: floating(0.23, 6, 0.009), pitch: 0.92, yaw: 0.31, contactShadow: true },
    { asset: "columnDamaged", type: "golden-arch-column", label: "金色拱门立柱", cluster: "right", slot: "accent", targetHeight: 116, materials: { stone: 0xf8e8b5, stoneDark: 0xc49a52, _defaultMat: 0xe6b64c }, glowMaterials: ["_defaultMat"], motion: floating(0.16, 4, 0.005), offset: [-26, 0], layoutId: "golden-arch" },
    { asset: "columnDamaged", type: "golden-arch-column", label: "金色拱门立柱", cluster: "right", slot: "accent", targetHeight: 108, materials: { stone: 0xffedbe, stoneDark: 0xcda65d, _defaultMat: 0xefc45d }, glowMaterials: ["_defaultMat"], motion: floating(0.16, 4, 0.005), offset: [26, 0], layoutId: "golden-arch" },
    { asset: "ruinCrossbeam", type: "golden-arch-beam", label: "金色拱门横梁", cluster: "right", slot: "accent", targetHeight: 28, materials: { stone: 0xffe8a4, stoneDark: 0xc99848, _defaultMat: 0xe8b348 }, glowMaterials: ["stone"], motion: floating(0.16, 4, 0.005), pitch: 1.02, offset: [0, -94], layoutId: "golden-arch" },
    { asset: "flowerPurple", type: "white-gold-flower", label: "白金花", cluster: "right", slot: "foreground", targetHeight: 48, materials: { grass: 0x78a95a, colorPurple: 0xfff9e7, _defaultMat: 0xfff9e7 }, glowMaterials: ["colorPurple"], motion: sway(0.8, 0.022) },
  ],
  "world-tree": [
    { asset: "worldRootWide", type: "world-tree-buttress", label: "世界树板根", cluster: "left", slot: "main", targetHeight: 176, materials: { woodBark: 0x624832, woodInner: 0x94714a, _defaultMat: 0x624832 }, motion: still, yaw: -0.28, contactShadow: true },
    { asset: "worldLog", type: "mossy-bark", label: "覆苔树皮", cluster: "left", slot: "back", targetHeight: 72, materials: { woodBark: 0x5b432f, woodInner: 0x8b6946, _defaultMat: 0x5b432f }, motion: still, pitch: 1.04, yaw: -0.55, offset: [8, -4], contactShadow: true },
    { asset: "hangingMoss", type: "root-moss", label: "板根苔藓", cluster: "left", slot: "accent", targetHeight: 76, materials: { grass: 0x4d9b69, _defaultMat: 0x4d9b69 }, motion: sway(0.38, 0.028), offset: [-8, -6] },
    { asset: "mushroomGroup", type: "glow-mushroom-cyan", label: "青色发光蘑菇", cluster: "left", slot: "foreground", targetHeight: 48, materials: { _defaultMat: 0xf0dfc5, colorRed: 0x64d8c7 }, glowMaterials: ["colorRed"], motion: glow(0.4, 0.18), offset: [-18, 0] },
    { asset: "mushroomGroup", type: "glow-mushroom-cyan", label: "青色发光蘑菇", cluster: "left", slot: "foreground", targetHeight: 40, materials: { _defaultMat: 0xf0dfc5, colorRed: 0x78e7d0 }, glowMaterials: ["colorRed"], motion: glow(0.46, 0.16), offset: [20, 2] },
    { asset: "worldStump", type: "ancient-world-stump", label: "古老树桩", cluster: "right", slot: "main", targetHeight: 152, materials: { woodBark: 0x684a31, woodInner: 0x9d7850, _defaultMat: 0x684a31 }, motion: still, yaw: 0.34, contactShadow: true },
    { asset: "worldLog", type: "world-root-small", label: "小型板根", cluster: "right", slot: "back", targetHeight: 68, materials: { woodBark: 0x563e2d, woodInner: 0x8b6746, _defaultMat: 0x563e2d }, motion: still, pitch: 1.08, yaw: 0.58, offset: [-8, -4], contactShadow: true },
    { asset: "mushroomGroup", type: "glow-mushroom-pink", label: "粉色发光蘑菇", cluster: "right", slot: "foreground", targetHeight: 48, materials: { _defaultMat: 0xf3e2ca, colorRed: 0xf18aac }, glowMaterials: ["colorRed"], motion: glow(0.42, 0.18), offset: [-18, 0] },
    { asset: "mushroomGroup", type: "glow-mushroom-blue", label: "蓝色发光蘑菇", cluster: "right", slot: "foreground", targetHeight: 42, materials: { _defaultMat: 0xf3e2ca, colorRed: 0x79cfff }, glowMaterials: ["colorRed"], motion: glow(0.48, 0.16), offset: [20, 2] },
    { asset: "broadleafBush", type: "world-tree-fern", label: "世界树蕨叶", cluster: "right", slot: "accent", targetHeight: 72, materials: { grass: 0x3f9364, _defaultMat: 0x3f9364 }, motion: sway(0.44, 0.026), offset: [6, 0], contactShadow: true },
  ],
};

const loader = new GLTFLoader();
const sourceModels = new Map<SceneDecorationAssetId, Promise<THREE.Group>>();

const slotXRatios: Record<SceneDecorationSlot, number> = {
  back: 0.16,
  main: 0.38,
  accent: 0.66,
  foreground: 0.84,
};

const DECORATION_MIN_BOTTOM_RATIO = 0.05;
const DECORATION_MAX_BOTTOM_RATIO = 0.5;
const DECORATION_VISIBLE_MARGIN_RATIO = 0.05;
const DECORATION_GAP = 18;

function hashText(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededFraction(key: string, salt: number) {
  let value = hashText(`${key}:${salt}`) + Math.imul(salt + 1, 0x9e3779b1);
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return ((value ^ (value >>> 15)) >>> 0) / 0x1_0000_0000;
}

export function sceneDecorationZone(side: SceneDecorationCluster, worldHeight: number): DecorationZone {
  const minY = worldHeight * DECORATION_VISIBLE_MARGIN_RATIO;
  const maxY = worldHeight * (1 - DECORATION_VISIBLE_MARGIN_RATIO);
  return side === "left"
    ? { minX: 60, maxX: 235, minY, maxY }
    : { minX: 485, maxX: 660, minY, maxY };
}

export function sceneDecorationSlotPoint(side: SceneDecorationCluster, slot: SceneDecorationSlot, worldHeight: number, seedKey = `${side}:${slot}`) {
  const zone = sceneDecorationZone(side, worldHeight);
  const xJitter = (seededFraction(seedKey, 1) - 0.5) * 0.16;
  const xRatio = THREE.MathUtils.clamp(slotXRatios[slot] + xJitter, 0.22, 0.78);
  const bottomRatio = DECORATION_MIN_BOTTOM_RATIO
    + seededFraction(seedKey, 2) * (DECORATION_MAX_BOTTOM_RATIO - DECORATION_MIN_BOTTOM_RATIO);
  return {
    x: zone.minX + (zone.maxX - zone.minX) * xRatio,
    y: worldHeight * (1 - bottomRatio),
    bottomRatio,
  };
}

function loadSourceModel(asset: SceneDecorationAssetId) {
  const cached = sourceModels.get(asset);
  if (cached) return cached;
  const promise = loader.loadAsync(sceneDecorationAssetUrls[asset]).then((gltf) => gltf.scene);
  sourceModels.set(asset, promise);
  return promise;
}

function materialFor(source: THREE.Material, placement: DecorationPlacement) {
  const color = placement.materials[source.name] ?? placement.materials._defaultMat;
  if (color === undefined) throw new Error(`No color mapping for material "${source.name}" on ${placement.type}`);
  const glows = placement.glowMaterials?.includes(source.name) ?? false;
  const material = new THREE.MeshStandardMaterial({
    name: source.name,
    color,
    roughness: glows ? 0.48 : 0.76,
    metalness: glows ? 0.08 : 0.01,
    flatShading: true,
    side: THREE.DoubleSide,
    emissive: glows ? color : 0x000000,
    emissiveIntensity: glows ? 0.3 : 0,
  });
  material.userData.baseEmissiveIntensity = material.emissiveIntensity;
  return material;
}

function cloneForScene(source: THREE.Group, placement: DecorationPlacement) {
  const clone = source.clone(true);
  clone.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry = object.geometry.clone();
    object.geometry.computeVertexNormals();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const replacements = materials.map((material) => materialFor(material, placement));
    object.material = Array.isArray(object.material) ? replacements : replacements[0];
    object.castShadow = false;
    object.receiveShadow = false;
  });
  return clone;
}

function normalizeModel(model: THREE.Group, placement: DecorationPlacement) {
  model.rotation.set(placement.pitch ?? 0, placement.yaw ?? 0, placement.roll ?? 0);
  let box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = placement.targetHeight / Math.max(size.y, 0.001);
  model.scale.setScalar(scale);
  box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
}

export function fitDecorationModelDepth(depthContainer: THREE.Object3D) {
  let box = new THREE.Box3().setFromObject(depthContainer);
  const originalDepth = box.getSize(new THREE.Vector3()).z;
  if (originalDepth > DECORATION_MAX_DEPTH) depthContainer.scale.z *= DECORATION_MAX_DEPTH / originalDepth;
  box = new THREE.Box3().setFromObject(depthContainer);
  depthContainer.position.z -= box.getCenter(new THREE.Vector3()).z;
  box = new THREE.Box3().setFromObject(depthContainer);
  depthContainer.userData.depthBounds = { minZ: box.min.z, maxZ: box.max.z, originalDepth };
  return box;
}

function addContactShadow(root: THREE.Group, model: THREE.Group) {
  const box = new THREE.Box3().setFromObject(model);
  const width = Math.max(24, box.getSize(new THREE.Vector3()).x * 0.82);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    new THREE.MeshBasicMaterial({ color: 0x13251a, transparent: true, opacity: 0.14, depthWrite: false }),
  );
  shadow.name = "decor:contact-shadow";
  shadow.scale.set(width / 2, Math.max(5, width * 0.11), 1);
  shadow.position.set(0, 2, -DECORATION_MAX_DEPTH / 2 - 0.08);
  root.add(shadow);
}

function addLavaCracks(root: THREE.Group, model: THREE.Group) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const crackHeight = Math.max(18, size.y * 0.34);
  const crackWidth = Math.max(3, size.x * 0.035);
  for (const [index, xRatio] of [-0.23, 0.04, 0.27].entries()) {
    const crack = new THREE.Mesh(
      new THREE.PlaneGeometry(crackWidth, crackHeight * (index === 1 ? 0.82 : 1)),
      new THREE.MeshBasicMaterial({ color: 0xff7a38, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    crack.name = "decor:lava-crack";
    crack.position.set(center.x + size.x * xRatio, box.min.y + size.y * (0.47 + index * 0.07), box.max.z + 0.04);
    crack.rotation.z = [-0.42, 0.25, -0.18][index];
    root.add(crack);
  }
}

export function fitDecorationRootIntoZone(root: THREE.Group, side: SceneDecorationCluster, toScene: ScenePointAdapter, worldHeight: number) {
  scaleDecorationRootToZone(root, side, toScene, worldHeight);
  const zone = decorationZoneSceneBox(side, toScene, worldHeight);
  let box = new THREE.Box3().setFromObject(root);
  if (box.min.x < zone.min.x) root.position.x += zone.min.x - box.min.x;
  if (box.max.x > zone.max.x) root.position.x -= box.max.x - zone.max.x;
  if (box.min.y < zone.min.y) root.position.y += zone.min.y - box.min.y;
  if (box.max.y > zone.max.y) root.position.y -= box.max.y - zone.max.y;

  box = new THREE.Box3().setFromObject(root);
  root.userData.sceneBounds = {
    minX: box.min.x,
    maxX: box.max.x,
    minY: box.min.y,
    maxY: box.max.y,
  };
}

export function scaleDecorationRootToZone(root: THREE.Group, side: SceneDecorationCluster, toScene: ScenePointAdapter, worldHeight: number) {
  const zone = decorationZoneSceneBox(side, toScene, worldHeight);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const fitScale = Math.min(
    1,
    (zone.max.x - zone.min.x) / Math.max(size.x, 0.001),
    (zone.max.y - zone.min.y) / Math.max(size.y, 0.001),
  ) * 0.97;
  if (fitScale < 1) root.scale.multiplyScalar(fitScale);
}

interface DecorationLayoutItem {
  key: string;
  roots: THREE.Group[];
  box: THREE.Box3;
}

function decorationZoneSceneBox(side: SceneDecorationCluster, toScene: ScenePointAdapter, worldHeight: number) {
  const zone = sceneDecorationZone(side, worldHeight);
  const first = toScene(zone.minX, zone.maxY);
  const second = toScene(zone.maxX, zone.minY);
  return new THREE.Box3(
    new THREE.Vector3(Math.min(first.x, second.x), Math.min(first.y, second.y), -Infinity),
    new THREE.Vector3(Math.max(first.x, second.x), Math.max(first.y, second.y), Infinity),
  );
}

function unionRootBoxes(roots: readonly THREE.Group[]) {
  const box = new THREE.Box3();
  for (const root of roots) box.union(new THREE.Box3().setFromObject(root));
  return box;
}

function translateRoots(roots: readonly THREE.Group[], x: number, y: number) {
  for (const root of roots) {
    root.position.x += x;
    root.position.y += y;
  }
}

function translatedBox(box: THREE.Box3, x: number, y: number) {
  return box.clone().translate(new THREE.Vector3(x, y, 0));
}

function overlapArea(first: THREE.Box3, second: THREE.Box3, gap = 0) {
  const overlapX = Math.max(0, Math.min(first.max.x + gap, second.max.x) - Math.max(first.min.x - gap, second.min.x));
  const overlapY = Math.max(0, Math.min(first.max.y + gap, second.max.y) - Math.max(first.min.y - gap, second.min.y));
  return overlapX * overlapY;
}

function clampBoxTranslation(box: THREE.Box3, zone: THREE.Box3, x: number, y: number) {
  const moved = translatedBox(box, x, y);
  let adjustedX = x;
  let adjustedY = y;
  if (moved.min.x < zone.min.x) adjustedX += zone.min.x - moved.min.x;
  if (moved.max.x > zone.max.x) adjustedX -= moved.max.x - zone.max.x;
  if (moved.min.y < zone.min.y) adjustedY += zone.min.y - moved.min.y;
  if (moved.max.y > zone.max.y) adjustedY -= moved.max.y - zone.max.y;
  return { x: adjustedX, y: adjustedY, box: translatedBox(box, adjustedX, adjustedY) };
}

export function arrangeDecorationCluster(
  cluster: THREE.Group,
  side: SceneDecorationCluster,
  sceneId: string,
  toScene: ScenePointAdapter,
  worldHeight: number,
) {
  const roots = cluster.children.filter((child): child is THREE.Group => (
    child instanceof THREE.Group
    && child.name.startsWith("decor:model:")
    && child.userData.assetState !== "error"
    && !new THREE.Box3().setFromObject(child).isEmpty()
  ));
  const grouped = new Map<string, THREE.Group[]>();
  for (const root of roots) {
    const key = String(root.userData.layoutId ?? root.uuid);
    const itemRoots = grouped.get(key) ?? [];
    itemRoots.push(root);
    grouped.set(key, itemRoots);
  }

  const items: DecorationLayoutItem[] = [...grouped].map(([key, itemRoots]) => ({
    key,
    roots: itemRoots,
    box: unionRootBoxes(itemRoots),
  })).sort((first, second) => {
    const firstSize = first.box.getSize(new THREE.Vector3());
    const secondSize = second.box.getSize(new THREE.Vector3());
    return secondSize.x * secondSize.y - firstSize.x * firstSize.y;
  });
  const zone = decorationZoneSceneBox(side, toScene, worldHeight);
  const worldZone = sceneDecorationZone(side, worldHeight);
  const placed: THREE.Box3[] = [];

  for (const item of items) {
    const seedX = seededFraction(`${sceneId}:${side}:${item.key}`, 7);
    const seedY = seededFraction(`${sceneId}:${side}:${item.key}`, 11);
    const candidates: Array<{ x: number; y: number; box: THREE.Box3; overlap: number }> = [];

    for (let attempt = 0; attempt < 72; attempt += 1) {
      const xRatio = (seedX + attempt * 0.61803398875) % 1;
      const bottomRatio = DECORATION_MIN_BOTTOM_RATIO
        + ((seedY + attempt * 0.38196601125) % 1) * (DECORATION_MAX_BOTTOM_RATIO - DECORATION_MIN_BOTTOM_RATIO);
      const worldX = worldZone.minX + xRatio * (worldZone.maxX - worldZone.minX);
      const target = toScene(worldX, worldHeight * (1 - bottomRatio));
      const center = item.box.getCenter(new THREE.Vector3());
      const candidate = clampBoxTranslation(item.box, zone, target.x - center.x, target.y - item.box.min.y);
      const overlap = placed.reduce((total, box) => total + overlapArea(candidate.box, box, DECORATION_GAP), 0);
      if (overlap === 0) {
        candidates.push({ ...candidate, overlap });
        break;
      }
      candidates.push({ ...candidate, overlap });
    }

    const selected = candidates.reduce((best, candidate) => candidate.overlap < best.overlap ? candidate : best);
    translateRoots(item.roots, selected.x, selected.y);
    item.box = selected.box;
    placed.push(selected.box);
    for (const root of item.roots) {
      root.userData.layoutOrigin = root.position.clone();
      const box = new THREE.Box3().setFromObject(root);
      root.userData.sceneBounds = { minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y };
    }
  }

  cluster.userData.layoutBoxes = placed.map((box) => ({ minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y }));
  return placed;
}

function disposeDetachedModel(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => material.dispose());
  });
}

export function mountSceneDecorationModels(
  sceneId: string,
  parent: THREE.Group,
  toScene: ScenePointAdapter,
  worldHeight: number,
) {
  const placements = scenePlacements[sceneId] ?? scenePlacements["world-tree"];
  const clusters = new Map<SceneDecorationCluster, THREE.Group>();
  for (const side of ["left", "right"] as const) {
    const cluster = new THREE.Group();
    cluster.name = `decor:cluster:${side}`;
    cluster.userData.cluster = side;
    cluster.userData.zone = sceneDecorationZone(side, worldHeight);
    parent.add(cluster);
    clusters.set(side, cluster);
  }

  const mounted: MountedSceneDecoration[] = [];
  const tasks: Promise<void>[] = [];
  for (const [placementIndex, placement] of placements.entries()) {
    const cluster = clusters.get(placement.cluster)!;
    const layoutKey = placement.layoutId ?? `${placementIndex}:${placement.type}`;
    const point = sceneDecorationSlotPoint(
      placement.cluster,
      placement.slot,
      worldHeight,
      `${sceneId}:${placement.cluster}:${layoutKey}`,
    );
    const offset = placement.offset ?? [0, 0];
    const root = new THREE.Group();
    root.name = `decor:model:${placement.type}`;
    root.userData.modelType = placement.type;
    root.userData.label = placement.label;
    root.userData.cluster = placement.cluster;
    root.userData.slot = placement.slot;
    root.userData.layoutId = layoutKey;
    root.userData.bottomRatio = point.bottomRatio;
    root.userData.assetUrl = sceneDecorationAssetUrls[placement.asset];
    root.userData.assetState = "loading";
    root.userData.worldPoint = { x: point.x + offset[0], y: point.y + offset[1] };
    root.position.copy(toScene(point.x + offset[0], point.y + offset[1]));
    root.position.z = DECORATION_ROOT_Z;
    cluster.add(root);
    mounted.push({ root, motion: placement.motion });

    if (typeof window === "undefined") continue;
    const task = loadSourceModel(placement.asset).then((source) => {
      const model = cloneForScene(source, placement);
      normalizeModel(model, placement);
      const depthContainer = new THREE.Group();
      depthContainer.name = "decor:camera-depth";
      depthContainer.add(model);
      fitDecorationModelDepth(depthContainer);
      root.add(depthContainer);
      if (placement.type.includes("lava-boulder") || placement.type.includes("obsidian")) addLavaCracks(root, depthContainer);
      if (placement.contactShadow) addContactShadow(root, depthContainer);
      if (parent.userData.resourcesDisposed) {
        root.removeFromParent();
        disposeDetachedModel(root);
        return;
      }
      scaleDecorationRootToZone(root, placement.cluster, toScene, worldHeight);
      root.userData.assetState = "ready";
    }).catch((error: unknown) => {
      root.userData.assetState = "error";
      console.warn(`Scene decoration failed to load: ${sceneDecorationAssetUrls[placement.asset]}`, error);
    });
    tasks.push(task);
  }

  parent.userData.decorationReady = Promise.all(tasks).then(() => {
    for (const side of ["left", "right"] as const) {
      arrangeDecorationCluster(clusters.get(side)!, side, sceneId, toScene, worldHeight);
    }
  });
  return mounted;
}

export async function preloadSceneDecorationModels() {
  if (typeof window === "undefined") return;
  await Promise.all((Object.keys(sceneDecorationAssetUrls) as SceneDecorationAssetId[]).map(loadSourceModel));
}

export function sceneDecorationPlacements(sceneId: string) {
  return scenePlacements[sceneId] ?? [];
}
