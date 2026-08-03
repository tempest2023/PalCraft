import { PalAuthoringSchema, type PalAuthoring } from "./authoringSchemas";

function pal(input: PalAuthoring) {
  return PalAuthoringSchema.parse(input);
}

export const palCatalog: readonly PalAuthoring[] = [
  pal({ id: "lamball", displayName: "棉悠悠", epithet: "软绒新芽", color: "#f5ead5", accent: "#9b7a66", tags: ["nature", "starter", "neutral"], gameplay: { sizeScore: 0.08, massClass: "light", shapeClass: "round", rarity: 1 } }),
  pal({ id: "cattiva", displayName: "捣蛋猫", epithet: "粉爪游侠", color: "#ef9da8", accent: "#873f59", tags: ["starter", "neutral"], gameplay: { sizeScore: 0.17, massClass: "light", shapeClass: "tall", rarity: 1 } }),
  pal({ id: "pengullet", displayName: "企丸丸", epithet: "水蓝先锋", color: "#74c8df", accent: "#285a79", tags: ["water", "ice", "starter"], gameplay: { sizeScore: 0.24, massClass: "light", shapeClass: "round", rarity: 1 } }),
  pal({ id: "chillette", displayName: "疾旋鼬", epithet: "冰风长尾", color: "#8fe0dc", accent: "#3c7fa1", tags: ["ice", "dragon"], gameplay: { sizeScore: 0.42, massClass: "normal", shapeClass: "wide", rarity: 2 } }),
  pal({ id: "dinossom", displayName: "花冠龙", epithet: "森野龙裔", color: "#8fcf75", accent: "#446f3e", tags: ["nature", "dragon"], gameplay: { sizeScore: 0.59, massClass: "normal", shapeClass: "tall", rarity: 3 } }),
  pal({ id: "astegon", displayName: "魔渊龙", epithet: "深渊重翼", color: "#57536f", accent: "#d16a72", tags: ["dark", "dragon", "ancient", "ground"], gameplay: { sizeScore: 0.86, massClass: "heavy", shapeClass: "wide", rarity: 5 } }),
  pal({ id: "jetragon", displayName: "空涡龙", epithet: "天穹终点", color: "#d9d5c9", accent: "#e9684a", tags: ["dragon", "flying", "legendary", "endgame"], gameplay: { sizeScore: 1, massClass: "heavy", shapeClass: "wide", rarity: 5 } }),
  pal({ id: "chikipi", displayName: "皮皮鸡", epithet: "草羽学徒", color: "#f3dfb5", accent: "#b8784d", tags: ["flying", "starter", "nature"], gameplay: { sizeScore: 0.05, massClass: "light", shapeClass: "round", rarity: 1 } }),
  pal({ id: "galeclaw", displayName: "天擒鸟", epithet: "追风利爪", color: "#d9cec1", accent: "#685d5a", tags: ["flying", "nature"], gameplay: { sizeScore: 0.2, massClass: "light", shapeClass: "wide", rarity: 2 } }),
  pal({ id: "nitewing", displayName: "疾风隼", epithet: "夜空猎手", color: "#8ba7c2", accent: "#3f4a6d", tags: ["flying", "dark"], gameplay: { sizeScore: 0.37, massClass: "normal", shapeClass: "wide", rarity: 2 } }),
  pal({ id: "beakon", displayName: "迅雷鸟", epithet: "雷羽破空", color: "#e9ce52", accent: "#3d5263", tags: ["flying", "electric"], gameplay: { sizeScore: 0.54, massClass: "normal", shapeClass: "wide", rarity: 3 } }),
  pal({ id: "relaxaurus", displayName: "佩克龙", epithet: "慵懒暴食龙", color: "#55b8d0", accent: "#2f6377", tags: ["dragon", "water"], gameplay: { sizeScore: 0.64, massClass: "heavy", shapeClass: "tall", rarity: 4 } }),
  pal({ id: "ragnahawk", displayName: "燧火鸟", epithet: "赤焰远翼", color: "#d97957", accent: "#663c47", tags: ["flying", "fire"], gameplay: { sizeScore: 0.72, massClass: "normal", shapeClass: "wide", rarity: 4 } }),
  pal({ id: "frostallion", displayName: "唤冬兽", epithet: "极霜天骑", color: "#cfeaf0", accent: "#6388a7", tags: ["flying", "ice", "legendary"], gameplay: { sizeScore: 0.9, massClass: "heavy", shapeClass: "tall", rarity: 5 } }),
  pal({ id: "fuack", displayName: "冲浪鸭", epithet: "蓝浪新手", color: "#6bbfe0", accent: "#2d5d87", tags: ["water", "starter", "summer"], gameplay: { sizeScore: 0.07, massClass: "light", shapeClass: "round", rarity: 1 } }),
  pal({ id: "teafant", displayName: "壶小象", epithet: "清泉幼象", color: "#8bcad7", accent: "#4d7c8f", tags: ["water", "nature"], gameplay: { sizeScore: 0.2, massClass: "normal", shapeClass: "round", rarity: 1 } }),
  pal({ id: "celaray", displayName: "鲁米儿", epithet: "潮面飞行", color: "#85d3c7", accent: "#347b75", tags: ["water", "flying"], gameplay: { sizeScore: 0.36, massClass: "light", shapeClass: "wide", rarity: 2 } }),
  pal({ id: "surfent", displayName: "滑水蛇", epithet: "碧潮长躯", color: "#559ebc", accent: "#285069", tags: ["water", "dragon"], gameplay: { sizeScore: 0.55, massClass: "normal", shapeClass: "wide", rarity: 3 } }),
  pal({ id: "azurobe", displayName: "碧海龙", epithet: "深蓝歌者", color: "#6b8fd0", accent: "#3a4a7c", tags: ["water", "dragon", "nature"], gameplay: { sizeScore: 0.7, massClass: "normal", shapeClass: "tall", rarity: 4 } }),
  pal({ id: "jormuntide", displayName: "覆海龙", epithet: "万潮之主", color: "#365f76", accent: "#d0b465", tags: ["water", "dragon", "legendary"], gameplay: { sizeScore: 0.92, massClass: "heavy", shapeClass: "wide", rarity: 5 } }),
  pal({ id: "lifmunk", displayName: "翠叶鼠", epithet: "遗迹拾荒者", color: "#8ecb68", accent: "#426e42", tags: ["nature", "starter", "ancient"], gameplay: { sizeScore: 0.06, massClass: "light", shapeClass: "round", rarity: 1 } }),
  pal({ id: "vixy", displayName: "玉藻狐", epithet: "草原寻宝狐", color: "#d8b789", accent: "#7b674b", tags: ["neutral", "starter", "ground"], gameplay: { sizeScore: 0.2, massClass: "light", shapeClass: "wide", rarity: 1 } }),
  pal({ id: "gumoss", displayName: "叶泥泥", epithet: "新芽泥团", color: "#b99a68", accent: "#617b31", tags: ["nature", "ground", "starter"], gameplay: { sizeScore: 0.21, massClass: "normal", shapeClass: "round", rarity: 1 } }),
  pal({ id: "daedream", displayName: "寐魔", epithet: "幽光梦行", color: "#8d78ad", accent: "#43395d", tags: ["dark", "ancient"], gameplay: { sizeScore: 0.35, massClass: "light", shapeClass: "tall", rarity: 2 } }),
  pal({ id: "tombat", displayName: "猫蝠怪", epithet: "暗夜巡游", color: "#5c6d92", accent: "#353655", tags: ["dark", "flying", "ancient"], gameplay: { sizeScore: 0.53, massClass: "normal", shapeClass: "wide", rarity: 3 } }),
  pal({ id: "menasting", displayName: "冥铠蝎", epithet: "黑甲遗民", color: "#4d5962", accent: "#b85e64", tags: ["dark", "ground", "electric", "ancient"], gameplay: { sizeScore: 0.74, massClass: "heavy", shapeClass: "wide", rarity: 4 } }),
  pal({ id: "mammorest", displayName: "森猛犸", epithet: "草原的古老守望者", color: "#66894f", accent: "#d5c568", tags: ["nature", "ground", "boss"], gameplay: { sizeScore: 0.94, massClass: "heavy", shapeClass: "wide", rarity: 5 } }),
  pal({ id: "moonqueen", displayName: "辉月伊", epithet: "悬于夜空的明月", color: "#697091", accent: "#d7c7eb", tags: ["dark", "neutral", "legendary", "summer"], gameplay: { sizeScore: 0.94, massClass: "heavy", shapeClass: "tall", rarity: 5 } }),
  pal({ id: "astralym", displayName: "枯星龙", epithet: "枯星遗骸", color: "#77748d", accent: "#55d6c5", tags: ["dark", "dragon", "legendary", "endgame"], gameplay: { sizeScore: 1, massClass: "heavy", shapeClass: "wide", rarity: 5 } }),
] as const;

export const palCatalogById = new Map(palCatalog.map((entry) => [entry.id, entry]));
