import type { Language } from "../i18n";
import type { Profile } from "../persistence/profile";

export type AchievementRarity = "common" | "uncommon" | "epic" | "legendary" | "mythic";
export type AchievementMetric = "merges" | "coins" | "orders" | "pals" | "routes" | "tier" | "upgrades";

type LocalizedCopy = Readonly<Record<Language, string>>;

export interface AchievementDefinition {
  id: string;
  metric: AchievementMetric;
  target: number;
  rarity: AchievementRarity;
  symbolCount: number;
  title: LocalizedCopy;
  unlockedDescription: LocalizedCopy;
}

const copy = (zh: string, en: string, ja: string): LocalizedCopy => ({
  "zh-CN": zh,
  "en-US": en,
  "ja-JP": ja,
});

const achievement = (
  id: string,
  metric: AchievementMetric,
  target: number,
  rarity: AchievementRarity,
  symbolCount: number,
  title: LocalizedCopy,
  unlockedDescription: LocalizedCopy,
): AchievementDefinition => ({ id, metric, target, rarity, symbolCount, title, unlockedDescription });

export const achievements: readonly AchievementDefinition[] = [
  achievement("merge-10", "merges", 10, "common", 1, copy("初次粘合", "First Fusion", "はじめての合成"), copy("两只帕鲁撞在一起，你的事业也撞出了第一点火花。", "Two Pals collided, and so did the first sparks of your career.", "2体のパルがぶつかり、あなたの合成人生にも火花が散った。")),
  achievement("merge-100", "merges", 100, "uncommon", 2, copy("熟练拼装", "Assembly Expert", "合成の手練れ"), copy("帕鲁们开始怀疑，你是不是偷偷看过合成说明书。", "The Pals suspect you found a secret fusion manual.", "パルたちは、あなたが秘密の合成マニュアルを読んだと疑っている。")),
  achievement("merge-1000", "merges", 1_000, "legendary", 3, copy("千锤百炼", "Forged by Fusion", "千錘百練"), copy("合成场的碰撞声，已经成了岛上的背景音乐。", "The fusion field's clatter is now the island's background music.", "合成フィールドの衝突音は、もはや島のBGMだ。")),
  achievement("merge-10000", "merges", 10_000, "mythic", 4, copy("万物归一", "All Become One", "万物帰一"), copy("据说世界树打了个喷嚏，因为你又合成了一只。", "The World Tree sneezed. Apparently, you fused another Pal.", "世界樹がくしゃみをした。またあなたが合成したらしい。")),

  achievement("coins-100", "coins", 100, "common", 1, copy("叮当作响", "Pocket Change", "コインの音"), copy("口袋终于会叮当作响了，虽然还不能称为富翁。", "Your pockets jingle now, even if nobody calls you rich yet.", "ポケットがようやくジャラジャラ鳴り始めた。")),
  achievement("coins-1000", "coins", 1_000, "uncommon", 2, copy("小有积蓄", "A Tidy Stash", "ささやかな貯金"), copy("功能台的商人看你的眼神，突然热情了起来。", "The workbench merchant suddenly remembers your name.", "作業台の商人が、急にあなたの名前を覚えた。")),
  achievement("coins-10000", "coins", 10_000, "epic", 3, copy("金币磁场", "Coin Magnet", "コイン磁場"), copy("金币似乎已经学会了自己向你的口袋飞。", "Coins appear to have learned how to fly into your pockets.", "コインが自分からポケットへ飛んでくるようになった。")),
  achievement("coins-100000", "coins", 100_000, "legendary", 4, copy("行走金库", "Walking Vault", "歩く金庫"), copy("你走路时的金属声，比帕鲁球还响亮。", "You make more metallic noise than a cart of Pal Spheres.", "歩くたびに、パルスフィアの荷車より派手な音がする。")),
  achievement("coins-1000000", "coins", 1_000_000, "mythic", 5, copy("金色传说", "Golden Legend", "黄金伝説"), copy("公会正在讨论，要不要直接把财务室交给你。", "The guild is considering putting you in charge of the treasury.", "ギルドは財務室ごとあなたに任せるか検討中だ。")),

  achievement("orders-1", "orders", 1, "common", 1, copy("开张大吉", "First Delivery", "初納品"), copy("第一份订单送达，公会居然真的给了好评。", "Your first order arrived, and the guild actually left a good review.", "初めての依頼が届き、ギルドから本当に高評価がついた。")),
  achievement("orders-10", "orders", 10, "uncommon", 2, copy("准时交付", "Right on Time", "時間どおり"), copy("订单终端已经学会在你靠近时提前开机。", "The order terminal now boots before you even reach it.", "依頼端末は、あなたが近づく前に起動するようになった。")),
  achievement("orders-100", "orders", 100, "epic", 3, copy("订单达人", "Delivery Virtuoso", "依頼の達人"), copy("仓库员一看到你，就开始自动腾空货架。", "Warehouse crews clear a shelf the moment they see you.", "倉庫係はあなたを見ると、すぐに棚を空け始める。")),
  achievement("orders-1000", "orders", 1_000, "legendary", 4, copy("公会支柱", "Guild Mainstay", "ギルドの大柱"), copy("公会的物流地图上，你已经被画成了一条主干道。", "On the guild's logistics map, you are now a major highway.", "ギルドの物流地図で、あなたは幹線道路として描かれている。")),
  achievement("orders-10000", "orders", 10_000, "mythic", 5, copy("永不打烊", "Always Open", "年中無休"), copy("没有人知道你什么时候睡觉，包括你自己。", "Nobody knows when you sleep, including you.", "いつ寝ているのか、本人を含めて誰も知らない。")),

  achievement("pals-5", "pals", 5, "common", 1, copy("初见朋友", "New Friends", "新しい友達"), copy("你的冒险小队终于凑得出一桌帕鲁牌了。", "Your expedition finally has enough Pals for game night.", "冒険隊でようやくゲーム会が開ける人数になった。")),
  achievement("pals-20", "pals", 20, "uncommon", 2, copy("生态笔记", "Field Notes", "生態ノート"), copy("图鉴的纸页开始不够用，叶泥泥建议改用叶子。", "The Paldeck is running out of pages. Vixy suggests leaves.", "図鑑のページが足りない。パルが葉っぱを提案した。")),
  achievement("pals-50", "pals", 50, "epic", 3, copy("行走图鉴", "Living Paldeck", "歩くパル図鑑"), copy("遇到不认识的帕鲁？大家已经习惯先来问你。", "Found an unfamiliar Pal? Everyone asks you first.", "知らないパルを見つけたら、みんなまずあなたに聞く。")),

  achievement("routes-1", "routes", 1, "common", 1, copy("第一枚航标", "First Beacon", "最初の航路標"), copy("第一条航路亮起，远处的岛屿正在向你招手。", "Your first route glows; distant islands are waving back.", "最初の航路が輝き、遠い島が手を振っている。")),
  achievement("routes-5", "routes", 5, "epic", 2, copy("半岛通", "Island Regular", "島々の常連"), copy("渡口的船员不再查你的地图，他们查你的行程。", "The ferrymen no longer check your map; they check your schedule.", "船員はもう地図ではなく、あなたの予定表を確認する。")),
  achievement("routes-10", "routes", 10, "legendary", 3, copy("世界树来信", "Letter from the Tree", "世界樹からの手紙"), copy("世界树寄来了一封信，信上只写着：“终于。”", "The World Tree sent a letter. It only says: 'Finally.'", "世界樹から手紙が届いた。「やっと」とだけ書かれている。")),

  achievement("tier-4", "tier", 4, "uncommon", 1, copy("稀有闪光", "Rare Spark", "レアの輝き"), copy("第一道稀有光芒落在场上，连金币都安静了一秒。", "A rare glow reached the field, and even the coins went quiet.", "レアな光がフィールドに降り、コインさえ一瞬静まった。")),
  achievement("tier-6", "tier", 6, "epic", 2, copy("传说现身", "Legend Appears", "伝説現る"), copy("传说帕鲁现身时，订单终端都忘了自己正在刷新。", "A legendary Pal appeared; the order terminal forgot to refresh.", "伝説のパルが現れ、依頼端末は更新を忘れた。")),
  achievement("tier-7", "tier", 7, "legendary", 3, copy("神话落地", "Myth Made Real", "神話の着地"), copy("神话不再是故事，而是在你的合成场里占了很大一块地方。", "Myth is no longer a story. It is taking up most of your field.", "神話はもう物語ではない。フィールドの大半を占領している。")),

  achievement("upgrades-5", "upgrades", 5, "uncommon", 1, copy("工坊学徒", "Workshop Apprentice", "工房の見習い"), copy("功能台冒出了第一缕可疑的烟，但它确实变强了。", "The workbench emitted suspicious smoke, but it is definitely stronger.", "作業台から怪しい煙が出たが、確実に強くなった。")),
  achievement("upgrades-15", "upgrades", 15, "epic", 2, copy("工程狂热", "Engineering Fever", "技術の熱狂"), copy("你已经能根据火花的味道，判断是哪个模块需要升级。", "You can identify an upgrade by the smell of its sparks.", "火花の匂いだけで、どの部品を強化すべきか分かる。")),
  achievement("upgrades-30", "upgrades", 30, "mythic", 3, copy("满配大师", "Fully Loaded", "フル装備の達人"), copy("功能台已经没有空位，连工具箱都被升级了。", "The workbench has no empty sockets. Even the toolbox got upgraded.", "作業台に空きスロットはない。工具箱まで強化済みだ。")),
];

const achievementById = new Map(achievements.map((definition) => [definition.id, definition]));

export function achievementMetricValue(metric: AchievementMetric, profile: Profile) {
  switch (metric) {
    case "merges": return profile.totalMerges;
    case "coins": return profile.totalCoinsEarned;
    case "orders": return profile.ordersCompleted;
    case "pals": return profile.discoveredPalIds.length;
    case "routes": return profile.routesCompleted.length;
    case "tier": return profile.bestTier;
    case "upgrades": return Object.values(profile.upgrades).reduce((sum, level) => sum + level, 0);
  }
}

export function achievementCondition(definition: AchievementDefinition, language: Language) {
  const formatted = new Intl.NumberFormat(language).format(definition.target);
  const conditions: Record<AchievementMetric, LocalizedCopy> = {
    merges: copy(`累计合成 ${formatted} 个帕鲁`, `Merge ${formatted} Pals in total`, `パルを累計${formatted}体合成する`),
    coins: copy(`累计获得 ${formatted} 枚金币`, `Earn ${formatted} coins in total`, `コインを累計${formatted}枚獲得する`),
    orders: copy(`累计交付 ${formatted} 份订单`, `Deliver ${formatted} orders in total`, `依頼を累計${formatted}件納品する`),
    pals: copy(`在图鉴中收录 ${formatted} 种帕鲁`, `Discover ${formatted} kinds of Pals`, `パルを${formatted}種類発見する`),
    routes: copy(`完成 ${formatted} 条不同的合成路线`, `Complete ${formatted} different merge routes`, `異なる合成ルートを${formatted}本クリアする`),
    tier: copy(`合成一只 ${formatted} 阶帕鲁`, `Create a tier ${formatted} Pal`, `ティア${formatted}のパルを合成する`),
    upgrades: copy(`在功能台累计升级 ${formatted} 次`, `Buy ${formatted} workbench upgrades`, `作業台で累計${formatted}回強化する`),
  };
  return conditions[definition.metric][language];
}

export function achievementAssetPath(id: string) {
  return `/assets/achievements/${id}.png`;
}

export function withAchievementUnlocked(profile: Profile, id: string, unlocked: boolean) {
  if (!achievementById.has(id)) return profile;
  const unlockedIds = new Set(profile.unlockedAchievementIds);
  const viewedIds = new Set(profile.viewedAchievementIds);
  if (unlocked) {
    if (unlockedIds.has(id)) return profile;
    unlockedIds.add(id);
    viewedIds.delete(id);
  } else {
    const changed = unlockedIds.delete(id) || viewedIds.delete(id);
    if (!changed) return profile;
    viewedIds.delete(id);
  }
  return { ...profile, unlockedAchievementIds: [...unlockedIds], viewedAchievementIds: [...viewedIds] };
}

export function withAllAchievementsUnlocked(profile: Profile, unlocked: boolean) {
  const unlockedAchievementIds = unlocked ? achievements.map((definition) => definition.id) : [];
  const previouslyUnlocked = new Set(profile.unlockedAchievementIds);
  const viewedAchievementIds = unlocked
    ? profile.viewedAchievementIds.filter((id) => previouslyUnlocked.has(id) && achievementById.has(id))
    : [];
  if (
    unlockedAchievementIds.length === profile.unlockedAchievementIds.length
    && unlockedAchievementIds.every((id, index) => id === profile.unlockedAchievementIds[index])
    && viewedAchievementIds.length === profile.viewedAchievementIds.length
    && viewedAchievementIds.every((id, index) => id === profile.viewedAchievementIds[index])
  ) return profile;
  return { ...profile, unlockedAchievementIds, viewedAchievementIds };
}

export function unreadAchievementCount(profile: Profile) {
  const unlockedIds = new Set(profile.unlockedAchievementIds);
  const viewedIds = new Set(profile.viewedAchievementIds);
  return achievements.filter((definition) => unlockedIds.has(definition.id) && !viewedIds.has(definition.id)).length;
}

export function withAchievementsViewed(profile: Profile) {
  const unlockedIds = new Set(profile.unlockedAchievementIds);
  const viewedIds = new Set(profile.viewedAchievementIds);
  let changed = false;
  for (const definition of achievements) {
    if (unlockedIds.has(definition.id) && !viewedIds.has(definition.id)) {
      viewedIds.add(definition.id);
      changed = true;
    }
  }
  return changed ? { ...profile, viewedAchievementIds: [...viewedIds] } : profile;
}

export function reconcileAchievements(profile: Profile) {
  const existing = new Set(profile.unlockedAchievementIds);
  const newlyUnlocked = achievements.filter((definition) => (
    !existing.has(definition.id) && achievementMetricValue(definition.metric, profile) >= definition.target
  ));
  if (newlyUnlocked.length === 0) return { profile, newlyUnlocked };
  return {
    profile: {
      ...profile,
      unlockedAchievementIds: [
        ...profile.unlockedAchievementIds,
        ...newlyUnlocked.map((definition) => definition.id),
      ],
    },
    newlyUnlocked,
  };
}

export function getAchievement(id: string) {
  return achievementById.get(id);
}
