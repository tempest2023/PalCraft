# 成就图片素材重做 Prompt 清单

> 状态：仅完成素材盘点与 Prompt 设计，尚未调用 gpt-image 生成图片。
>
> 当前成就 PR 实际新增 PNG 为 0 张。成就图标全部由 `src/achievements/AchievementIcon.tsx` 动态绘制，因此与新版 UI PNG 的风格不一致。

## 1. 建议生成范围

建议将动态成就图标替换为 28 张独立素材：

- 主菜单通用成就图标：1 张
- 成就页总览图标：1 张
- 具体成就图标：26 张
- 不生成锁定版、Toast 版或多语言版，统一复用原图并由 CSS 处理状态

## 2. 统一设计规则

- 原始生成：1024×1024。
- 游戏文件：审核后缩放到 512×512 RGBA PNG。
- 生成时使用纯色 `#00FFFF` 色键背景，之后移除为透明背景。
- 图标是透明底的独立主体，不生成黄色方形底板；菜单现有的米色按钮底板继续由 CSS 提供。
- 具体成就不再套用通用奖章或奖杯，而是直接使用与类别对应的主体：合成标记、金币、订单完成标记、帕鲁头像、路线旗帜、星级和齿轮。
- 只有主菜单的通用“成就”入口保留奖杯；成就页总览使用奖杯与各类别主体的组合。
- 同系列的难度数量梯度统一为 `1 → 3 → 9 → 18 → 约 100`。不足五档的系列从前往后依次取用，例如四档系列使用 `1/3/9/18`，三档系列使用 `1/3/9`。
- `1/3/9/18` 档需要尽量准确可数；最高的“约 100”档使用密密麻麻、接近铺满画面的对象群表达，不要求用户逐个数清。
- 不在图片里绘制数值、文字或稀有度名称。
- 类别主体保留自己的自然基础配色，稀有度通过统一的轮廓、底部阴影或第二色表达，避免把金币画成绿色奖章、把帕鲁画成紫色奖杯。

## 3. 输入参考图

| 参考图片 | 用法 |
|---|---|
| `/Users/rentao/Downloads/美术风格参考.png` | 整体美术语言参考 |
| `public/assets/ui/generated/paldex.png` | 现有角色类 UI 图标的风格、留白与复杂度参考 |
| `public/assets/ui/generated/feature-station.png` | 现有功能类 UI 图标的色块与复杂度参考 |
| `public/assets/ui/generated/instructions.png` | 现有通用 UI 图标的轮廓与留白参考 |
| `public/assets/ui/generated/merge-path.png` | 现有合成语义与捣蛋猫简化方式参考 |
| 用户提供的首页截图 | 只用于判断实际使用尺寸和风格不一致问题，不作为编辑目标 |

## 4. 统一母 Prompt

每张图片的完整 Prompt 等于以下母 Prompt 加上第 5 节表格中的单项 Prompt。

```text
Use case: stylized-concept
Asset type: square 2D mobile-game achievement icon

Create exactly one polished 1024×1024 mobile-game UI icon on a perfectly flat solid #00FFFF chroma-key background for later background removal. Match the supplied PalCraft UI references: fresh pastoral mood, soft natural palette, clean flat color shapes, rounded friendly geometry, low detail, and one restrained flat lower-right shadow.

The icon must be a bare standalone symbol, not a button or tile. Center the complete composition, let it occupy about 78% of the canvas, and preserve at least 11% clear padding on every side. It must remain recognizable at 44–76 px.

Individual achievement subject rules:
- Do not put the category subject inside a medal, trophy, badge, shield, ribbon, or framed emblem.
- Use the actual requested category object as the complete icon subject: fusion marks for merging, coins for coin achievements, completed-order tokens for order achievements, Cattiva heads for Pal collection, finish flags for routes, stars around a Pal crest for tier achievements, and gears for upgrades.
- The progression stages use 1, 3, 9, 18, and approximately 100 category objects. Render exactly 1, 3, 9, or 18 objects when requested. For the approximately-100 stage, create a deliberately dense field or heap that visually reads as around one hundred objects; density is more important than making every object individually countable.
- For 3 objects use a compact triangular group. For 9 use a clear three-by-three cluster. For 18 use three compact rows of six or an equally readable dense arrangement. For approximately 100, fill most of the usable icon area with tightly packed overlapping objects while preserving the outer safe padding.
- Keep every repeated object low-detail and consistent. Do not substitute the requested objects with abstract dots, rays, confetti, or written numbers.
- The generic main-menu and summary assets are explicit exceptions and may use a trophy as requested by their individual prompts.

Rarity accent palettes:
- WHITE: warm ivory outline or rim, muted warm-gray lower shadow, and a restrained deep-sage edge where contrast is required.
- GREEN: fresh leaf-green outline or secondary shape with a deep-sage lower shadow.
- PURPLE: muted orchid-purple outline or secondary shape with a deep-plum lower shadow.
- GOLD: soft golden-yellow outline or secondary shape with a restrained amber lower shadow.
- RED: restrained coral-red outline or secondary shape with a deep-burgundy lower shadow.

Keep recognizable category base colors intact. Coins remain warm gold, Cattiva heads retain coral-pink and cream features, completed-order tokens remain warm cream with a deep-sage check, and route flags remain soft golden yellow. Apply rarity color mainly to the outline, rim, lower shadow, connecting stroke, or one secondary flat shape.

The #00FFFF background must remain perfectly uniform with no shadow, gradient, texture, reflection, floor plane, or lighting variation. Do not use cyan anywhere in the icon.

No words, letters, numbers, rarity labels, logo, frame, square tile, background scene, ornate gold trim, laurel, gem, crystal, decorative leaves, spark particles, magical glow, glossy 3D rendering, metallic reflection, photorealism, complex texture, watermark, or multiple alternatives.
```

## 5. 素材与单项 Prompt

| # | 目标文件 | 用途 / 成就 | 设计 | 单项 Prompt |
|---:|---|---|---|---|
| 1 | `public/assets/ui/generated/achievement.png` | 主菜单“成就”入口 | 单个通用金色奖杯 | `Exactly one GOLD trophy, centered and front-facing, with one large simple five-point warm-cream star on its cup. Use a broad friendly silhouette matching the simplicity of the existing feature-station and instructions icons. This generic navigation icon is allowed to use a trophy.` |
| 2 | `public/assets/achievements/summary.png` | 成就页顶部总览 | 奖杯与类别主体组合 | `One large GOLD trophy in the center, surrounded by exactly five small category symbols: one golden paw-imprint coin, one coral-pink Cattiva head, one warm-cream completed-order token with a deep-sage check, one soft-golden finish flag, and one rounded six-tooth gear. Keep all six subjects separate and readable. This is a compact overview of the achievement system, not a pile of repeated trophies.` |
| 3 | `public/assets/achievements/merge-10.png` | 初次粘合 | 1 个合成标记，白色稀有度 | `Exactly one fusion mark based on the existing merge-path icon: two small simplified deep-sage Cattiva heads converge through two short WHITE-accent strokes into one larger coral-pink Cattiva head. No medal, trophy, badge, or surrounding frame.` |
| 4 | `public/assets/achievements/merge-100.png` | 熟练拼装 | 3 个合成标记，绿色稀有度 | `Exactly three separate fusion marks in a compact triangular group. Each mark shows two tiny deep-sage Cattiva heads converging into one larger coral-pink Cattiva head. Use GREEN accents for the converging strokes and lower shadows. No medal or trophy.` |
| 5 | `public/assets/achievements/merge-1000.png` | 千锤百炼 | 9 个合成标记，金色稀有度 | `Exactly nine simplified fusion marks arranged as a readable three-by-three cluster. Each low-detail mark shows two tiny Pal heads converging into one larger head. Use GOLD connecting strokes and lower shadows. Keep all nine marks visible; no medal or trophy.` |
| 6 | `public/assets/achievements/merge-10000.png` | 万物归一 | 18 个合成标记，红色稀有度 | `Exactly eighteen very simple fusion marks arranged in three compact rows of six. Each mark is a tiny two-into-one Pal-head merge symbol. Use RED connecting strokes and lower shadows. The result should feel busy and difficult while all eighteen units remain visible. No medal or trophy.` |
| 7 | `public/assets/achievements/coins-100.png` | 叮当作响 | 1 枚金币，白色稀有度 | `Exactly one front-facing golden coin matching the existing coin icon: broad raised rim, recessed paw imprint, restrained amber lower-right thickness. Add only a WHITE rarity rim and warm-gray lower shadow. No medal, trophy, purse, chest, or extra coin.` |
| 8 | `public/assets/achievements/coins-1000.png` | 小有积蓄 | 3 枚金币，绿色稀有度 | `Exactly three golden paw-imprint coins in a compact triangular pile. Keep every coin silhouette countable. Apply GREEN rarity accents only to the outer rims and lower shadows. No medal, trophy, purse, or chest.` |
| 9 | `public/assets/achievements/coins-10000.png` | 金币磁场 | 9 枚金币，紫色稀有度 | `Exactly nine golden paw-imprint coins arranged as a compact three-by-three cluster with slight natural overlap but no hidden coins. Apply PURPLE rarity accents to the rims and lower shadows. No medal or trophy.` |
| 10 | `public/assets/achievements/coins-100000.png` | 行走金库 | 18 枚金币，金色稀有度 | `Exactly eighteen golden paw-imprint coins arranged as a rich compact heap with three readable rows of six. Keep the coins countable and use GOLD rarity highlights with restrained amber shadows. No chest, bag, medal, or trophy.` |
| 11 | `public/assets/achievements/coins-1000000.png` | 金色传说 | 约 100 枚金币，红色稀有度 | `A dense overflowing field of approximately one hundred small golden paw-imprint coins, tightly packed and overlapping across most of the usable icon area while preserving the safe padding. The image must feel almost impossibly full of coins. Use RED rarity accents around the outer edge and in the deepest lower shadows. Do not organize the coins into a medal, trophy, bag, or chest.` |
| 12 | `public/assets/achievements/orders-1.png` | 开张大吉 | 1 个订单完成标记，白色稀有度 | `Exactly one completed-order token matching the existing order-complete icon: one broad deep-sage check centered on one simple warm-cream circular disc. Add a WHITE rarity rim and warm-gray lower shadow. No medal, trophy, parchment, or text.` |
| 13 | `public/assets/achievements/orders-10.png` | 准时交付 | 3 个订单完成标记，绿色稀有度 | `Exactly three warm-cream completed-order tokens with deep-sage checks in a compact triangular group. Apply GREEN rarity accents to the outer rims and lower shadows. No medal, trophy, parchment, or text.` |
| 14 | `public/assets/achievements/orders-100.png` | 订单达人 | 9 个订单完成标记，紫色稀有度 | `Exactly nine warm-cream completed-order tokens with deep-sage checks arranged as a clear three-by-three cluster. Apply PURPLE rarity accents to the rims and lower shadows. Keep every token visible. No medal or trophy.` |
| 15 | `public/assets/achievements/orders-1000.png` | 公会支柱 | 18 个订单完成标记，金色稀有度 | `Exactly eighteen simplified completed-order tokens arranged in three compact rows of six. Each token is a warm-cream disc with one deep-sage check. Use GOLD rarity rims and restrained amber lower shadows. No medal, trophy, document text, or decorative seal.` |
| 16 | `public/assets/achievements/orders-10000.png` | 永不打烊 | 约 100 个订单完成标记，红色稀有度 | `A dense field of approximately one hundred tiny completed-order tokens, packed edge-to-edge across most of the usable icon area. Each token is a simple warm-cream disc with a deep-sage check; at small scale they may form a dense checked pattern. Use RED rarity accents around the mass and in the lower shadows. No medal or trophy.` |
| 17 | `public/assets/achievements/pals-5.png` | 初见朋友 | 1 个捣蛋猫头像，白色稀有度 | `Exactly one flat simplified Cattiva head matching the supplied paldex icon: coral-pink cat-like face, two pointed ears, tiny cheek tufts, and two small cream or pale-cyan eye shapes. Add a WHITE rarity outline and warm-gray lower shadow. No medal, trophy, book, or frame.` |
| 18 | `public/assets/achievements/pals-20.png` | 生态笔记 | 3 个捣蛋猫头像，绿色稀有度 | `Exactly three simplified coral-pink Cattiva heads in a compact triangular group. Keep all three faces distinct and recognizable. Use GREEN rarity outlines and deep-sage lower shadows. No medal, trophy, book, or frame.` |
| 19 | `public/assets/achievements/pals-50.png` | 行走图鉴 | 9 个捣蛋猫头像，紫色稀有度 | `Exactly nine simplified coral-pink Cattiva heads arranged as a readable three-by-three collection. Keep the pointed ears and cheek tufts recognizable while reducing facial detail. Use PURPLE rarity outlines and deep-plum lower shadows. No medal, trophy, book, or frame.` |
| 20 | `public/assets/achievements/routes-1.png` | 第一枚航标 | 1 面路线完成旗，白色稀有度 | `Exactly one simple route-complete flag matching the existing route-complete icon: one soft-golden flag on a short pole with one deep-sage check. Add a WHITE rarity edge and warm-gray lower shadow. No medal, trophy, map, terrain, or landmarks.` |
| 21 | `public/assets/achievements/routes-5.png` | 半岛通 | 3 面路线完成旗，紫色稀有度 | `Exactly three soft-golden route-complete flags with deep-sage checks in a compact triangular group. Apply PURPLE rarity accents to the flag edges, poles, and lower shadows. No medal, trophy, map, terrain, or landmarks.` |
| 22 | `public/assets/achievements/routes-10.png` | 世界树来信 | 9 面路线完成旗，金色稀有度 | `Exactly nine simplified route-complete flags arranged as a three-by-three expedition cluster. Each flag is soft golden yellow with one deep-sage check. Use GOLD rarity highlights and restrained amber lower shadows. No medal, trophy, tree, map, island, or landscape.` |
| 23 | `public/assets/achievements/tier-4.png` | 稀有闪光 | 帕鲁徽记＋1 颗星，绿色稀有度 | `One simplified generic pointed-ear Pal head crest with exactly one large five-point star beside it. Use a GREEN rarity outline and deep-sage lower shadow. The Pal crest and the single star are the complete subject; no medal, trophy, crown, rays, or extra stars.` |
| 24 | `public/assets/achievements/tier-6.png` | 传说现身 | 帕鲁徽记＋3 颗星，紫色稀有度 | `One simplified generic pointed-ear Pal head crest surrounded by exactly three five-point stars in a compact triangular arrangement. Use PURPLE rarity outlines and deep-plum lower shadows. No medal, trophy, crown, rays, or extra stars.` |
| 25 | `public/assets/achievements/tier-7.png` | 神话落地 | 帕鲁徽记＋9 颗星，金色稀有度 | `One simplified generic pointed-ear Pal head crest surrounded by exactly nine five-point stars in a balanced ring or three-by-three halo. Use GOLD rarity highlights and restrained amber lower shadows. Keep all nine stars visible. No medal, trophy, crown, rays, or extra stars.` |
| 26 | `public/assets/achievements/upgrades-5.png` | 工坊学徒 | 1 个齿轮，绿色稀有度 | `Exactly one plain rounded six-tooth gear inspired by the existing feature-station icon. Use a warm-cream base with GREEN rarity faces and a deep-sage lower shadow. No medal, trophy, flask, wrench, hammer, or extra mechanical detail.` |
| 27 | `public/assets/achievements/upgrades-15.png` | 工程狂热 | 3 个齿轮，紫色稀有度 | `Exactly three plain rounded six-tooth gears in a compact triangular group. Use warm-cream base shapes with PURPLE rarity faces and deep-plum lower shadows. Keep all three gears distinct. No medal, trophy, flask, wrench, or hammer.` |
| 28 | `public/assets/achievements/upgrades-30.png` | 满配大师 | 9 个齿轮，红色稀有度 | `Exactly nine simplified rounded six-tooth gears arranged as a readable three-by-three machinery cluster. Use warm-cream base shapes with RED rarity faces and deep-burgundy lower shadows. Keep all nine gears visible. No medal, trophy, flask, wrench, hammer, or complex machinery.` |

## 6. 明确不生成的重复素材

| 项目 | 处理方式 | 原因 |
|---|---|---|
| `*-locked.png` | 不生成 | 使用 CSS 灰度、透明度和现有锁标覆盖 |
| Toast 专用图标 | 不生成 | 与对应成就复用同一 PNG |
| DEV 工具专用图标 | 不生成 | 与对应成就复用同一 PNG |
| 多语言版本 | 不生成 | 图片中不包含文字 |
| 数值版本 | 不生成 | 数量由对应类别主体的实际个数或密集程度表达 |

## 7. 生成前待确认事项

1. 是否生成完整的 28 张，而不是只重做首页的单个成就入口。
2. 是否同意具体成就全部改用类别主体，仅通用入口保留奖杯。
3. 是否同意难度数量梯度使用 `1/3/9/18/约100`，其中“约100”以密集覆盖为主要目标。
4. 是否完全不绘制数字，数量只通过类别主体的个数或密集程度表达。
5. 稀有度是否通过类别主体的轮廓、底部阴影或第二色表达，而不破坏金币、捣蛋猫等主体的自然基础配色。
6. 图标本身是否保持无方形底板，由现有页面 CSS 承担按钮底板。
