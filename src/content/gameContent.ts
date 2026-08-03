import type { MergeRoute, SceneDefinition } from "./schemas";
import { z } from "zod";
import { RouteAuthoringSchema, SceneAuthoringSchema } from "./authoringSchemas";
import { palCatalog } from "./palCatalog";
import { compileRouteAuthoring } from "./routeCompiler";
import { compileSceneAuthoring } from "./sceneCompiler";
import { sceneLayouts } from "./sceneLayouts";
import { balanceConfig } from "./balanceConfig";

type SceneAuthoringInput = z.input<typeof SceneAuthoringSchema>;

function fixedRoute(
  id: string,
  displayName: string,
  description: string,
  sceneTags: string[],
  difficulty: "easy" | "normal" | "hard",
  fixedPalIds: string[],
) {
  return compileRouteAuthoring(RouteAuthoringSchema.parse({
    id,
    displayName,
    description,
    sceneTags,
    difficulty,
    densityScale: difficulty === "hard" ? 1.12 : difficulty === "easy" ? 0.94 : 1,
    bounceOffset: difficulty === "hard" ? -0.03 : 0,
    mode: "fixed",
    tierCount: 7,
    terminalPalId: fixedPalIds[fixedPalIds.length - 1],
    fixedPalIds,
  }), palCatalog);
}

export const windIslandRoute = fixedRoute(
  "wind-island-route", "风岛森语", "从初识的草原伙伴一路成长，唤醒守望风起之岛的森猛犸。",
  ["nature", "starter", "ground"], "easy",
  ["lamball", "cattiva", "pengullet", "chillette", "dinossom", "azurobe", "mammorest"],
);
export const bambooValleyRoute = fixedRoute(
  "bamboo-valley-route", "翠竹灵踪", "沿竹影寻找溪谷守护者，让自然系伙伴完成第一次真正的远征。",
  ["nature", "flying"], "easy",
  ["chikipi", "lifmunk", "gumoss", "daedream", "galeclaw", "chillette", "dinossom"],
);
export const tideIslandsRoute = fixedRoute(
  "tide-islands-route", "万潮之路", "跨过群岛与深蓝海沟，最终与万潮之主覆海龙会合。",
  ["water", "flying", "dragon"], "normal",
  ["fuack", "teafant", "pengullet", "celaray", "surfent", "azurobe", "jormuntide"],
);
export const obsidianRoute = fixedRoute(
  "obsidian-route", "黑曜龙脉", "穿过灼热裂隙与黑曜矿脉，追寻沉睡在地心的魔渊龙。",
  ["fire", "dark", "ancient"], "normal",
  ["lifmunk", "vixy", "daedream", "tombat", "menasting", "ragnahawk", "astegon"],
);
export const sandstoneRoute = fixedRoute(
  "sandstone-route", "砂海遗民", "在风蚀台地收集失落讯号，找到守卫古代遗迹的冥铠蝎。",
  ["ground", "electric", "ancient"], "normal",
  ["chikipi", "cattiva", "lifmunk", "vixy", "tombat", "beakon", "menasting"],
);
export const silverSnowRoute = fixedRoute(
  "silver-snow-route", "极霜天路", "攀上白银雪线，在疾风与冰脊之间迎接唤冬兽。",
  ["ice", "flying"], "hard",
  ["pengullet", "teafant", "chillette", "galeclaw", "nitewing", "beakon", "frostallion"],
);
export const sakuraIslandRoute = fixedRoute(
  "sakura-island-route", "月樱巡礼", "追随花瓣与暖风越过岛屿，最终在月色中与辉月伊会合。",
  ["nature", "summer", "dark"], "hard",
  ["chikipi", "lifmunk", "cattiva", "galeclaw", "nitewing", "dinossom", "moonqueen"],
);
export const fallenRealmRoute = fixedRoute(
  "fallen-realm-route", "天坠回响", "调查破碎晶簇中的远古脉冲，直面重新苏醒的魔渊龙。",
  ["dark", "electric", "ancient"], "hard",
  ["lifmunk", "daedream", "galeclaw", "tombat", "beakon", "menasting", "astegon"],
);
export const sunshineRoute = fixedRoute(
  "sunshine-route", "天阳飞升", "穿越浮空圣境的光之航道，终于与传说中的空涡龙并肩。",
  ["flying", "legendary", "endgame"], "hard",
  ["chikipi", "galeclaw", "nitewing", "beakon", "ragnahawk", "frostallion", "jetragon"],
);
export const worldTreeRoute = fixedRoute(
  "world-tree-route", "终星树冠", "登上世界树冠层，在群星阴影中挑战隐藏的最终首领枯星龙。",
  ["dark", "dragon", "legendary", "endgame"], "hard",
  ["cattiva", "chillette", "relaxaurus", "moonqueen", "astegon", "jetragon", "astralym"],
);

export const routes: MergeRoute[] = [
  windIslandRoute,
  bambooValleyRoute,
  tideIslandsRoute,
  obsidianRoute,
  sandstoneRoute,
  silverSnowRoute,
  sakuraIslandRoute,
  fallenRealmRoute,
  sunshineRoute,
  worldTreeRoute,
];

// Backwards-compatible exports for tooling and old save migration tests.
export const dragonRoute = windIslandRoute;
export const skyRoute = silverSnowRoute;
export const oceanRoute = tideIslandsRoute;
export const ancientRoute = obsidianRoute;
export const stormRoute = fallenRealmRoute;
export const wildTideRoute = sakuraIslandRoute;

function makeScene(input: {
  id: string;
  displayName: string;
  subtitle: string;
  description: string;
  route: MergeRoute;
  order: number;
  targetOrders: number;
  sphereAsset: string;
  story: string;
  victoryStory: string;
  layoutKey: string;
  modifier: SceneAuthoringInput["modifier"];
  palette: { sky: string; ground: string; boundary: string; accent: string };
  kind?: "mainline" | "dlc";
  available?: boolean;
}) {
  const kind = input.kind ?? "mainline";
  const rewardIndex = Math.min(balanceConfig.economy.firstCompletionCoinsByCampaignOrder.length - 1, Math.max(0, input.order - 1));
  return compileSceneAuthoring(SceneAuthoringSchema.parse({
    id: input.id,
    displayName: input.displayName,
    subtitle: input.subtitle,
    description: input.description,
    biomeTags: input.route.sceneTags,
    unlock: { minCompletedRoutes: kind === "mainline" ? input.order - 1 : 64, minBestTier: 1 },
    routePolicy: { mode: "explicit", routeIds: [input.route.id], recommendedRouteId: input.route.id },
    campaign: {
      kind,
      order: input.order,
      sphereAsset: input.sphereAsset,
      targetOrders: input.targetOrders,
      firstCompletionCoins: balanceConfig.economy.firstCompletionCoinsByCampaignOrder[rewardIndex],
      repeatCompletionCoins: balanceConfig.economy.repeatCompletionCoinsByCampaignOrder[rewardIndex],
      story: input.story,
      victoryStory: input.victoryStory,
      available: input.available ?? true,
    },
    palette: input.palette,
    visualLayers: [
      { kind: "disc", count: 18, size: [8, 36], region: { x: [0.03, 0.97], y: [0.08, 0.94] }, colorRole: "accent", opacity: 0.18 },
      { kind: "bar", count: 12, size: [12, 42], region: { x: [0.04, 0.96], y: [0.46, 0.96] }, colorRole: "boundary", opacity: 0.16, rotation: 0.7 },
      { kind: "diamond", count: 10, size: [4, 12], region: { x: [0.05, 0.95], y: [0.1, 0.9] }, colorRole: "sky", opacity: 0.2, rotation: 0.78 },
    ],
    layoutVariants: sceneLayouts[input.layoutKey],
    defaultLayoutVariantId: sceneLayouts[input.layoutKey][0].id,
    modifier: input.modifier,
  }), routes);
}

export const grasslandScene = makeScene({
  id: "wind-island", displayName: "风起之岛", subtitle: "帕洛斯群岛 · 主线 01", description: "开阔草场适合熟悉投掷与合成。",
  route: windIslandRoute, order: 1, targetOrders: 15, sphereAsset: "basic", layoutKey: "verdant-basin",
  story: "你与捣蛋猫在一艘失控的小艇上醒来。远处的世界树闪着微光，而岛上的森猛犸正守着第一枚远征徽记。成为帕鲁训练师的旅程，从风起之岛开始。",
  victoryStory: "森猛犸认可了你的合成技巧，并用巨足踏开通往北方的石门。竹叶从门后飘来，翠竹溪谷已经开放。",
  modifier: { type: "surface-friction", zoneId: "meadow-main", label: "标准地表", strength: 1 },
  palette: { sky: "#d8edc4", ground: "#7daa5d", boundary: "#294c36", accent: "#f0bd57" },
});
export const bambooValleyScene = makeScene({
  id: "bamboo-valley", displayName: "翠竹溪谷", subtitle: "竹影水道 · 主线 02", description: "竹林气流轻轻修正帕鲁的移动方向。",
  route: bambooValleyRoute, order: 2, targetOrders: 15, sphereAsset: "mega", layoutKey: "bamboo-valley",
  story: "溪谷的竹林被异常气流困住。你与捣蛋猫沿水声前进，寻找能够重新引导季风的花冠龙。",
  victoryStory: "花冠龙让枯萎的竹海重新抽芽，一条顺流而下的水路显现，直通潮风群岛。",
  modifier: { type: "flow-zone", zoneId: "bamboo-breeze", label: "竹林季风", strength: 0.72, direction: [0.35, -0.15] },
  palette: { sky: "#cfe8b8", ground: "#6fa56a", boundary: "#245944", accent: "#d7cf63" },
});
export const oceanScene = makeScene({
  id: "tide-islands", displayName: "潮风群岛", subtitle: "外海群岛 · 主线 03", description: "横向海流周期改变帕鲁轨迹。",
  route: tideIslandsRoute, order: 3, targetOrders: 15, sphereAsset: "giga", layoutKey: "azure-current",
  story: "海图被潮水撕成碎片，覆海龙的低鸣却从每一座岛下传来。只有完成群岛订单，才能让航路再次连成一线。",
  victoryStory: "覆海龙托起沉没的航标，黑色火山在西方露出轮廓。下一站是遍布熔岩的黑曜焦土。",
  modifier: { type: "flow-zone", zoneId: "tidal-stream", label: "周期海流", strength: 1.05, direction: [1, 0] },
  palette: { sky: "#c8e8e2", ground: "#69aeb1", boundary: "#244f5c", accent: "#f2d486" },
});
export const volcanoScene = makeScene({
  id: "obsidian-wastes", displayName: "黑曜焦土", subtitle: "熔岩环带 · 主线 04", description: "热浪脉冲会定时打散中央拥堵。",
  route: obsidianRoute, order: 4, targetOrders: 15, sphereAsset: "tera", layoutKey: "ember-crater",
  story: "魔渊龙沉睡在焦土下方，失控的地热正在吞没营地。你必须在喷发前重启古代冷却塔。",
  victoryStory: "魔渊龙收拢黑翼，焦土的震动终于平息。火山灰散去后，南方的砂岩台地露出古老阶梯。",
  modifier: { type: "impulse-zone", zoneId: "thermal-vent", label: "热浪喷口", activationMessage: "火山喷口释放热浪", strength: 1.2, direction: [0, -1], intervalTicks: 240 },
  palette: { sky: "#d6b19a", ground: "#765249", boundary: "#382f31", accent: "#ef8d52" },
});
export const desertScene = makeScene({
  id: "sandstone-plateau", displayName: "砂岩台地", subtitle: "风蚀高原 · 主线 05", description: "粗粝沙带会显著减慢移动。",
  route: sandstoneRoute, order: 5, targetOrders: 16, sphereAsset: "master", layoutKey: "sunscorched-ruins",
  story: "协会留下的讯号塔被砂暴掩埋，冥铠蝎守着唯一完好的能源核心。这里开始，远征订单将更加严苛。",
  victoryStory: "讯号塔重新点亮，来自北境的求救声穿过沙暴。白银雪山的冰层正在异常崩裂。",
  modifier: { type: "surface-friction", zoneId: "deep-sand", label: "高摩擦沙带", strength: 1.38 },
  palette: { sky: "#efd7a5", ground: "#c79357", boundary: "#634638", accent: "#f2c061" },
});
export const snowScene = makeScene({
  id: "silver-snow", displayName: "白银雪山", subtitle: "北境雪线 · 主线 06", description: "低摩擦冰面让碰撞后的滑行更远。",
  route: silverSnowRoute, order: 6, targetOrders: 16, sphereAsset: "legend", layoutKey: "frostbound-slope",
  story: "唤冬兽的长鸣令整座雪山结冰。你要在银白风暴中修复观测站，并找出气候失控的原因。",
  victoryStory: "唤冬兽踏碎了封住山口的冰墙，暖风带来第一片樱花。樱花岛正在海雾中等待。",
  modifier: { type: "surface-friction", zoneId: "mirror-ice", label: "低摩擦冰面", strength: 0.55 },
  palette: { sky: "#dce9e8", ground: "#9cbfc5", boundary: "#3e6170", accent: "#f1e7bc" },
});
export const sakurajimaScene = makeScene({
  id: "sakura-island", displayName: "樱花岛", subtitle: "花霞群岛 · 主线 07", description: "日照区会提高区域内的订单收益。",
  route: sakuraIslandRoute, order: 7, targetOrders: 17, sphereAsset: "ultimate", layoutKey: "sunlit-island",
  story: "岛上的花期被异常月光困在同一天。你与捣蛋猫追随花瓣，寻找辉月伊与通往天空裂隙的航标。",
  victoryStory: "辉月伊用月光点亮花火航标，一座破碎大陆从云层上方显现——那就是天坠之地。",
  modifier: { type: "reward-zone", zoneId: "sun-blessing", label: "樱光祝福", strength: 1.1 },
  palette: { sky: "#f2d4dd", ground: "#8fbb72", boundary: "#4f5860", accent: "#ef9fb4" },
});
export const feybreakScene = makeScene({
  id: "fallen-realm", displayName: "天坠之地", subtitle: "晶簇断层 · 主线 08", description: "远古能量会按固定节拍横扫场地。",
  route: fallenRealmRoute, order: 8, targetOrders: 17, sphereAsset: "exotic", layoutKey: "fallen-realm",
  story: "漂浮大陆的古代装置仍在运转，脉冲把帕鲁推向断崖。所有线索都指向更高处的天阳乡。",
  victoryStory: "魔渊龙击碎了失控的脉冲核心，金色升降台从遗迹深处升起，带你前往天阳乡。",
  modifier: { type: "impulse-zone", zoneId: "ancient-pulse", label: "能量脉冲", activationMessage: "远古能量脉冲横扫场地", strength: 0.92, direction: [1, 0], intervalTicks: 300, alternateDirection: true },
  palette: { sky: "#cfc8d8", ground: "#77758d", boundary: "#3d3b55", accent: "#d6b5ef" },
});
export const sunshineScene = makeScene({
  id: "sunshine-realm", displayName: "天阳乡", subtitle: "浮空圣境 · 主线 09", description: "强烈日照会强化订单区域。",
  route: sunshineRoute, order: 9, targetOrders: 18, sphereAsset: "ancient-1", layoutKey: "sunshine-realm",
  story: "天阳乡悬在云海尽头，空涡龙守护着通往世界树的最后一道天空之门。",
  victoryStory: "空涡龙承认了你的训练师资格，并愿意载你飞越风暴。世界树的树冠终于触手可及。",
  modifier: { type: "reward-zone", zoneId: "solar-blessing", label: "天阳祝福", strength: 1.15 },
  palette: { sky: "#f1dfb6", ground: "#a9b96d", boundary: "#4c5f55", accent: "#f1b95b" },
});
export const worldTreeScene = makeScene({
  id: "world-tree", displayName: "世界树", subtitle: "树冠禁域 · 主线 10", description: "最终调查区汇集了最危险的环境变化。",
  route: worldTreeRoute, order: 10, targetOrders: 18, sphereAsset: "ancient-2", layoutKey: "world-tree-crown",
  story: "树冠深处没有庆典，只有来自群星之外的枯星龙。你与一路结识的帕鲁伙伴将在这里完成最后一次远征。",
  victoryStory: "枯星龙的星尘散入树冠，帕洛斯群岛重新亮起航灯。捣蛋猫跳上你的肩膀——这次冒险结束了，但新的海域仍在等待。",
  modifier: { type: "reward-zone", zoneId: "canopy-blessing", label: "树冠祝福", strength: 1.2 },
  palette: { sky: "#d9e8ca", ground: "#5f8a62", boundary: "#23483b", accent: "#e6d486" },
});

const dlcDefinitions = [
  ["wildlife-sanctuary-1", "第一禁猎区", "禁猎区调查许可尚未开放"],
  ["wildlife-sanctuary-2", "第二禁猎区", "高危生态调查内容"],
  ["wildlife-sanctuary-3", "第三禁猎区", "传说帕鲁保护区域"],
  ["oil-rig", "海上勘探油田", "海上设施远征内容"],
] as const;

export const dlcScenes = dlcDefinitions.map(([id, displayName, description], index) => makeScene({
  id, displayName, subtitle: "DLC 远征 · 敬请期待", description,
  route: worldTreeRoute, order: 11 + index, targetOrders: 18, sphereAsset: "ancient-2", layoutKey: "world-tree-crown",
  story: `${displayName}的远征档案尚未解密。`, victoryStory: `${displayName}将在后续远征资料片中开放。`,
  modifier: { type: "reward-zone", zoneId: "canopy-blessing", label: "未开放区域", strength: 1 },
  palette: { sky: "#aeb9b0", ground: "#66736a", boundary: "#303b35", accent: "#b6aa74" },
  kind: "dlc", available: false,
}));

export const mainlineScenes: SceneDefinition[] = [
  grasslandScene,
  bambooValleyScene,
  oceanScene,
  volcanoScene,
  desertScene,
  snowScene,
  sakurajimaScene,
  feybreakScene,
  sunshineScene,
  worldTreeScene,
];

export const scenes: SceneDefinition[] = [...mainlineScenes, ...dlcScenes];

export const gameContent = {
  version: "content-0.8.0",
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
