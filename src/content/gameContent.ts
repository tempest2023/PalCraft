import type { MergeRoute, SceneDefinition } from "./schemas";
import { RouteAuthoringSchema, SceneAuthoringSchema } from "./authoringSchemas";
import { palCatalog } from "./palCatalog";
import { compileRouteAuthoring } from "./routeCompiler";
import { compileSceneAuthoring } from "./sceneCompiler";
import { sceneLayouts } from "./sceneLayouts";

function fixedRoute(input: Parameters<typeof RouteAuthoringSchema.parse>[0]) {
  return compileRouteAuthoring(RouteAuthoringSchema.parse(input), palCatalog);
}

export const dragonRoute = fixedRoute({
  id: "dragon-ascent",
  displayName: "龙脉远征",
  description: "从草原伙伴一路合成至传说中的空涡龙。",
  sceneTags: ["nature", "starter", "dragon", "fire", "endgame"],
  difficulty: "normal",
  densityScale: 1,
  bounceOffset: 0,
  mode: "fixed",
  tierCount: 7,
  terminalPalId: "jetragon",
  fixedPalIds: ["lamball", "cattiva", "pengullet", "chillette", "dinossom", "astegon", "jetragon"],
});

export const skyRoute = fixedRoute({
  id: "skyward-flight",
  displayName: "长空巡游",
  description: "轻盈的飞行伙伴拥有更高弹性，也更容易被场地气流改变方向。",
  sceneTags: ["flying", "ice", "water", "ancient", "endgame"],
  difficulty: "hard",
  densityScale: 0.82,
  bounceOffset: 0.08,
  mode: "fixed",
  tierCount: 7,
  terminalPalId: "jetragon",
  fixedPalIds: ["chikipi", "galeclaw", "nitewing", "beakon", "ragnahawk", "frostallion", "jetragon"],
  epithetOverrides: { jetragon: "长空霸主" },
});

export const oceanRoute = fixedRoute({
  id: "ocean-current",
  displayName: "潮汐谱系",
  description: "沿着浅海、巨浪与深蓝龙影前进，在海流中保持合成路线。",
  sceneTags: ["water", "summer", "nature", "endgame"],
  difficulty: "normal",
  densityScale: 1.06,
  bounceOffset: -0.03,
  mode: "fixed",
  tierCount: 7,
  terminalPalId: "jetragon",
  fixedPalIds: ["fuack", "teafant", "celaray", "surfent", "azurobe", "jormuntide", "jetragon"],
  epithetOverrides: { jetragon: "越海天穹" },
});

export const ancientRoute = fixedRoute({
  id: "ancient-echo",
  displayName: "遗迹回响",
  description: "从微光精灵到远古巨龙，路线更重、更拥挤，但订单价值更高。",
  sceneTags: ["ground", "dark", "electric", "ancient", "legendary", "fire", "endgame"],
  difficulty: "hard",
  densityScale: 1.22,
  bounceOffset: -0.08,
  mode: "fixed",
  tierCount: 7,
  terminalPalId: "jetragon",
  fixedPalIds: ["lifmunk", "gumoss", "daedream", "tombat", "menasting", "astegon", "jetragon"],
  epithetOverrides: { astegon: "地心守望", jetragon: "远古终焉" },
});

export const stormRoute = fixedRoute({
  id: "stormborne-evolution",
  displayName: "雷云进化",
  description: "从轻盈飞禽进入暗夜雷云，最终以远古电能唤醒空涡龙。",
  sceneTags: ["electric", "dark", "ancient", "flying", "ground", "endgame"],
  difficulty: "hard",
  densityScale: 1.08,
  bounceOffset: 0.03,
  mode: "fixed",
  tierCount: 7,
  terminalPalId: "jetragon",
  fixedPalIds: ["chikipi", "galeclaw", "daedream", "tombat", "beakon", "menasting", "jetragon"],
  epithetOverrides: { beakon: "雷云先驱", jetragon: "天穹电核" },
});

export const wildTideRoute = fixedRoute({
  id: "wild-tide-symbiosis",
  displayName: "森潮共生",
  description: "水岸生灵与林间飞影交汇，沿岛链和深海巨兽合成至空涡龙。",
  sceneTags: ["water", "nature", "summer", "flying", "dragon", "endgame"],
  difficulty: "normal",
  densityScale: 0.98,
  bounceOffset: 0.02,
  mode: "fixed",
  tierCount: 7,
  terminalPalId: "jetragon",
  fixedPalIds: ["fuack", "galeclaw", "teafant", "surfent", "azurobe", "jormuntide", "jetragon"],
  epithetOverrides: { galeclaw: "林海巡风", jetragon: "森潮天穹" },
});

export const routes: MergeRoute[] = [dragonRoute, skyRoute, oceanRoute, ancientRoute, stormRoute, wildTideRoute];

function scene(input: Parameters<typeof SceneAuthoringSchema.parse>[0]) {
  return compileSceneAuthoring(SceneAuthoringSchema.parse(input), routes);
}

export const grasslandScene = scene({
  id: "verdant-basin",
  displayName: "风起草原",
  subtitle: "世界树南麓 · 01号合成场",
  description: "标准摩擦与开阔草地，适合熟悉投掷和合成。",
  biomeTags: ["nature", "starter"],
  unlock: { minCompletedRoutes: 0, minBestTier: 1 },
  routePolicy: { mode: "explicit", routeIds: [dragonRoute.id, skyRoute.id, wildTideRoute.id], recommendedRouteId: dragonRoute.id },
  palette: { sky: "#d8edc4", ground: "#7daa5d", boundary: "#294c36", accent: "#f0bd57" },
  visualLayers: [
    { kind: "disc", count: 18, size: [18, 48], region: { x: [0.02, 0.98], y: [0.72, 0.98] }, colorRole: "boundary", opacity: 0.2 },
    { kind: "bar", count: 14, size: [10, 24], region: { x: [0.03, 0.97], y: [0.12, 0.92] }, colorRole: "accent", opacity: 0.12, rotation: 1.5 },
  ],
  layoutVariants: sceneLayouts["verdant-basin"],
  defaultLayoutVariantId: "meadow-open",
  modifier: { type: "surface-friction", zoneId: "meadow-main", label: "标准地表", strength: 1 },
});

export const oceanScene = scene({
  id: "azure-current",
  displayName: "远洋潮庭",
  subtitle: "群岛外海 · 02号合成场",
  description: "横向海流周期改变帕鲁轨迹，轻型路线尤其敏感。",
  biomeTags: ["water", "flying"],
  unlock: { minCompletedRoutes: 0, minBestTier: 3 },
  routePolicy: { mode: "explicit", routeIds: [oceanRoute.id, skyRoute.id, wildTideRoute.id], recommendedRouteId: oceanRoute.id },
  palette: { sky: "#c8e8e2", ground: "#69aeb1", boundary: "#244f5c", accent: "#f2d486" },
  visualLayers: [
    { kind: "bar", count: 18, size: [18, 46], region: { x: [0.04, 0.96], y: [0.18, 0.92] }, colorRole: "accent", opacity: 0.16 },
    { kind: "disc", count: 14, size: [4, 14], region: { x: [0.06, 0.94], y: [0.12, 0.9] }, colorRole: "sky", opacity: 0.28 },
  ],
  layoutVariants: sceneLayouts["azure-current"],
  defaultLayoutVariantId: "tidal-open",
  modifier: { type: "flow-zone", zoneId: "tidal-stream", label: "周期海流", strength: 1.05, direction: [1, 0] },
});

export const desertScene = scene({
  id: "sunscorched-ruins",
  displayName: "赤沙遗迹",
  subtitle: "沙丘腹地 · 03号合成场",
  description: "粗粝沙带显著减速，重型路线需要更精确的力量控制。",
  biomeTags: ["ground", "fire"],
  unlock: { minCompletedRoutes: 1, minBestTier: 1 },
  routePolicy: { mode: "explicit", routeIds: [ancientRoute.id, dragonRoute.id, stormRoute.id], recommendedRouteId: ancientRoute.id },
  palette: { sky: "#efd7a5", ground: "#c79357", boundary: "#634638", accent: "#f2c061" },
  visualLayers: [
    { kind: "disc", count: 12, size: [44, 110], region: { x: [0, 1], y: [0.7, 1] }, colorRole: "accent", opacity: 0.13 },
    { kind: "bar", count: 10, size: [14, 34], region: { x: [0.08, 0.92], y: [0.12, 0.72] }, colorRole: "boundary", opacity: 0.13 },
  ],
  layoutVariants: sceneLayouts["sunscorched-ruins"],
  defaultLayoutVariantId: "dune-open",
  modifier: { type: "surface-friction", zoneId: "deep-sand", label: "高摩擦沙带", strength: 1.38 },
});

export const snowScene = scene({
  id: "frostbound-slope",
  displayName: "霜封雪山",
  subtitle: "北境雪线 · 04号合成场",
  description: "中央冰面降低空气阻力，碰撞后的滑行距离更远。",
  biomeTags: ["ice", "flying"],
  unlock: { minCompletedRoutes: 1, minBestTier: 4 },
  routePolicy: { mode: "explicit", routeIds: [skyRoute.id, dragonRoute.id, stormRoute.id], recommendedRouteId: skyRoute.id },
  palette: { sky: "#dce9e8", ground: "#9cbfc5", boundary: "#3e6170", accent: "#f1e7bc" },
  visualLayers: [
    { kind: "diamond", count: 28, size: [3, 10], region: { x: [0.04, 0.96], y: [0.08, 0.94] }, colorRole: "accent", opacity: 0.32, rotation: 0.78 },
    { kind: "bar", count: 10, size: [18, 48], region: { x: [0.04, 0.96], y: [0.2, 0.85] }, colorRole: "sky", opacity: 0.24, rotation: -0.15 },
  ],
  layoutVariants: sceneLayouts["frostbound-slope"],
  defaultLayoutVariantId: "ice-open",
  modifier: { type: "surface-friction", zoneId: "mirror-ice", label: "低摩擦冰面", strength: 0.55 },
});

export const volcanoScene = scene({
  id: "ember-crater",
  displayName: "灼热火山",
  subtitle: "熔岩环带 · 05号合成场",
  description: "喷口定时释放向上的热浪脉冲，打散中央拥堵。",
  biomeTags: ["fire", "dragon"],
  unlock: { minCompletedRoutes: 2, minBestTier: 5 },
  routePolicy: { mode: "explicit", routeIds: [dragonRoute.id, ancientRoute.id, stormRoute.id], recommendedRouteId: dragonRoute.id },
  palette: { sky: "#d6b19a", ground: "#765249", boundary: "#382f31", accent: "#ef8d52" },
  visualLayers: [
    { kind: "diamond", count: 20, size: [4, 13], region: { x: [0.06, 0.94], y: [0.14, 0.92] }, colorRole: "accent", opacity: 0.34 },
    { kind: "bar", count: 12, size: [16, 42], region: { x: [0.08, 0.92], y: [0.52, 0.95] }, colorRole: "boundary", opacity: 0.36, rotation: 0.7 },
  ],
  layoutVariants: sceneLayouts["ember-crater"],
  defaultLayoutVariantId: "crater-open",
  modifier: { type: "impulse-zone", zoneId: "thermal-vent", label: "热浪喷口", activationMessage: "火山喷口释放热浪", strength: 1.2, direction: [0, -1], intervalTicks: 240 },
});

export const feybreakScene = scene({
  id: "fallen-realm",
  displayName: "天坠之地",
  subtitle: "晶簇断层 · 06号合成场",
  description: "远古能量以固定节拍横扫场地，方向随周期反转。",
  biomeTags: ["dark", "electric", "ancient"],
  unlock: { minCompletedRoutes: 3, minBestTier: 6 },
  routePolicy: { mode: "explicit", routeIds: [ancientRoute.id, skyRoute.id, stormRoute.id], recommendedRouteId: ancientRoute.id },
  palette: { sky: "#cfc8d8", ground: "#77758d", boundary: "#3d3b55", accent: "#d6b5ef" },
  visualLayers: [
    { kind: "diamond", count: 22, size: [10, 32], region: { x: [0.03, 0.97], y: [0.1, 0.94] }, colorRole: "accent", opacity: 0.22, rotation: 0.78 },
    { kind: "bar", count: 9, size: [20, 52], region: { x: [0.06, 0.94], y: [0.18, 0.82] }, colorRole: "boundary", opacity: 0.24, rotation: -0.55 },
  ],
  layoutVariants: sceneLayouts["fallen-realm"],
  defaultLayoutVariantId: "pulse-open",
  modifier: { type: "impulse-zone", zoneId: "ancient-pulse", label: "能量脉冲", activationMessage: "远古能量脉冲横扫场地", strength: 0.92, direction: [1, 0], intervalTicks: 300, alternateDirection: true },
});

export const sakurajimaScene = scene({
  id: "sunlit-island",
  displayName: "天阳岛",
  subtitle: "日照群岛 · 07号合成场",
  description: "中央日照区提升订单收益，鼓励主动整理高阶帕鲁。",
  biomeTags: ["summer", "nature", "water"],
  unlock: { minCompletedRoutes: 4, minBestTier: 6 },
  routePolicy: { mode: "explicit", routeIds: [oceanRoute.id, dragonRoute.id, wildTideRoute.id], recommendedRouteId: oceanRoute.id },
  palette: { sky: "#f1dfb6", ground: "#8fbb72", boundary: "#416455", accent: "#efb86b" },
  visualLayers: [
    { kind: "disc", count: 22, size: [5, 18], region: { x: [0.06, 0.94], y: [0.08, 0.9] }, colorRole: "accent", opacity: 0.27 },
    { kind: "diamond", count: 18, size: [4, 11], region: { x: [0.08, 0.92], y: [0.12, 0.92] }, colorRole: "sky", opacity: 0.38, rotation: 0.78 },
  ],
  layoutVariants: sceneLayouts["sunlit-island"],
  defaultLayoutVariantId: "sun-open",
  modifier: { type: "reward-zone", zoneId: "sun-blessing", label: "日照祝福", strength: 1.15 },
});

export const worldTreeScene = scene({
  id: "world-tree-crown",
  displayName: "世界树",
  subtitle: "世界树冠层 · 08号合成场",
  description: "高风险终局调查区，祝福区提高订单价值并汇集全部路线。",
  biomeTags: ["nature", "legendary", "endgame"],
  unlock: { minCompletedRoutes: 5, minBestTier: 7 },
  routePolicy: { mode: "tagged", requiredRouteTags: ["endgame"], recommendedRouteId: dragonRoute.id },
  palette: { sky: "#d9e8ca", ground: "#5f8a62", boundary: "#23483b", accent: "#e6d486" },
  visualLayers: [
    { kind: "bar", count: 18, size: [22, 60], region: { x: [0.02, 0.98], y: [0.56, 0.98] }, colorRole: "boundary", opacity: 0.34, rotation: 1.2 },
    { kind: "disc", count: 20, size: [14, 46], region: { x: [0.02, 0.98], y: [0.05, 0.42] }, colorRole: "accent", opacity: 0.18 },
  ],
  layoutVariants: sceneLayouts["world-tree-crown"],
  defaultLayoutVariantId: "canopy-open",
  modifier: { type: "reward-zone", zoneId: "canopy-blessing", label: "树冠祝福", strength: 1.42 },
});

export const scenes: SceneDefinition[] = [
  grasslandScene,
  oceanScene,
  desertScene,
  snowScene,
  volcanoScene,
  feybreakScene,
  sakurajimaScene,
  worldTreeScene,
];

export const gameContent = {
  version: "content-0.5.0",
  routes,
  scenes,
} as const;

export function getRoute(routeId: string) {
  return routes.find((route) => route.id === routeId);
}

export function getScene(sceneId: string) {
  return scenes.find((candidate) => candidate.id === sceneId);
}

export function compatibleRoutes(sceneDefinition: SceneDefinition) {
  return sceneDefinition.approvedRouteIds
    .map((routeId) => getRoute(routeId))
    .filter((route): route is MergeRoute => Boolean(route));
}
