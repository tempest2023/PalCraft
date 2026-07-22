# 成就图片素材重做 Prompt 清单

> 状态：第二版 28 张素材已按本地权威捣蛋猫素材和“不规则数量堆叠”规则重新生成、审核并接入。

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
- 合成成就使用“奖杯主体 + 奖杯杯身上的捣蛋猫头像徽记”，不再使用两只头像合成一只头像的二合一构图；数量梯度通过奖杯数量表达。
- 金币、订单、帕鲁收集、路线、等级和升级成就继续直接使用类别主体；主菜单保留通用奖杯，成就页总览使用带捣蛋猫徽记的奖杯与各类别主体组合。
- 任何出现捣蛋猫的图片，都必须同时参考本地立绘和图鉴图标，保留其尖耳、额顶三簇毛、两侧三叉脸颊毛、青蓝色半眯眼、小鼻与自信表情；禁止替换为普通狐狸、幼猫或圆眼吉祥物。
- 同系列的难度数量梯度统一为 `1 → 3 → 9 → 18 → 约 99（密密麻麻）`。不足五档的系列从前往后依次取用，例如四档系列使用 `1/3/9/18`，三档系列使用 `1/3/9`。
- 数量增长必须表现为逐渐变高、变宽、变密的“不规则物件堆”，不能把同一图形简单缩小后排成网格、矩阵或等距队列。
- `3` 档使用轻微遮挡的自然三角堆，三个主体有前后层次、大小差异和少量旋转；`9` 档使用前中后三层的不规则小山；`18` 档使用明显更高、更密的多层物件山；`约 99` 档使用几乎铺满安全区的密集物件海，允许大量合理遮挡，只要求传达“多得数不清”。
- 重复主体不能像复制粘贴：同一主体允许约 ±12% 的大小差异、约 ±10° 的角度差异、不同的遮挡深度和轻微位置错落，但仍需保持同一套视觉语言。
- 画面重心保持稳定：最大的主体放在前景中下部，较小主体逐层向后上方延伸；外轮廓要形成自然的拱形、山形或溢出形，而不是矩形边界。
- 不在图片里绘制数值、文字或稀有度名称。
- 类别主体保留自己的自然基础配色，稀有度通过统一的轮廓、底部阴影或第二色表达，避免把金币画成绿色奖章、把帕鲁画成紫色奖杯。

### 2.1 奖杯数量堆叠构图

| 数量档 | 构图方式 | 视觉目标 | 明确禁止 |
|---:|---|---|---|
| 1 | 单个大奖杯居中，杯身捣蛋猫徽记清晰 | 初次达成、主体明确 | 额外小奖杯、漂浮头像 |
| 3 | 前景两个较大奖杯，后上方一个略小奖杯；杯身和把手轻微遮挡，角度与高度不同 | 开始形成“奖杯堆” | 三等分横排、完全同尺寸、完全同角度 |
| 9 | 前景 3 个较大、中景 4 个重叠、后景 2 个较小；整体形成不规则拱形小山 | 数量明显增加，仍能大致数清 | 3×3 网格、矩形边界、等距复制 |
| 18 | 前景约 6 个、中景约 7 个、后景约 5 个；每层都错位，前大后小，局部合理遮挡 | 高而密的奖杯山，带有“很多”的压迫感 | 3×6 阵列、直线行列、为了塞下数量而统一缩得很小 |
| 约 99 | 大奖杯作为前景锚点，中小奖杯向后上方连续堆叠并溢出成奖杯海；中心层可以大量遮挡 | 多得数不清、接近收藏仓库溢出 | 平铺纹理、规则蜂窝、整齐矩阵、所有奖杯同样清晰 |

所有奖杯杯身均保留同一个准确的捣蛋猫头像徽记，但允许因透视和遮挡简化内部细节。数量越高，主要通过堆叠高度、纵深、遮挡和外轮廓规模表达，而不是仅靠缩小图标。

## 3. 输入参考图

| 参考图片 | 用法 |
|---|---|
| `/Users/rentao/Downloads/美术风格参考.png` | 整体美术语言参考 |
| `public/assets/pals/cattiva/portrait.png` | 捣蛋猫身份与身体/头部特征的权威参考 |
| `public/assets/ui/generated/paldex.png` | 捣蛋猫头像的权威 UI 简化方式，同时参考风格、留白与复杂度 |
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
- Merge achievements are an explicit trophy exception: use repeated trophies, each with an accurate Cattiva head emblem on the cup. Never use a two-heads-into-one fusion diagram.
- For other specific categories, do not put the category subject inside a medal, trophy, badge, shield, ribbon, or framed emblem.
- Use the actual requested category object as the complete icon subject: coins for coin achievements, completed-order tokens for order achievements, accurate Cattiva heads for Pal collection, finish flags for routes, stars around an accurate Cattiva crest for tier achievements, and gears for upgrades.
- Whenever Cattiva appears, match the supplied local portrait and paldex references exactly: coral-pink head, tall pointed ears, three distinct forehead tufts, three-pronged cheek fur on both sides, narrow pale-cyan eyes with dark pupils, tiny nose, and confident mischievous expression. Do not invent a generic cat, fox, round-eyed mascot, white muzzle, or open mouth.
- The progression stages use 1, 3, 9, 18, and approximately 99 category objects. Render exactly 1, 3, 9, or 18 objects when requested. For the approximately-99 stage, create a deliberately dense overflowing heap that visually reads as too many to count; density and abundance are more important than literal countability.
- Never arrange repeated objects in a grid, matrix, straight row, equal spacing, or uniform copy-paste pattern. Never communicate progress only by shrinking the same symbol so more copies fit.
- For 3 objects, create a natural triangular pile with one object slightly behind and above two foreground objects. Vary scale by about 8–12%, rotate objects subtly within about ±10 degrees, and use restrained overlap so the composition feels placed by hand.
- For 9 objects, build an irregular three-depth mound: several larger foreground objects, partially overlapped middle objects, and smaller raised background objects. The outer silhouette should form a compact arch or hill, not a rectangle.
- For 18 objects, build a visibly taller and denser multi-layer heap with staggered rows, varied scale, varied rotation, and believable partial occlusion. Preserve enough handles, rims, ears, flags, or category silhouettes to communicate the object count without making every object equally prominent.
- For approximately 99 objects, create an overflowing object sea or treasure hoard that almost fills the safe area. Use several depth layers, strong foreground-to-background scale falloff, dense overlap, and a few cropped interior objects while keeping the overall outer silhouette clean. Do not create a tiled pattern.
- Keep every repeated object low-detail and stylistically consistent, but not pixel-identical. Do not substitute the requested objects with abstract dots, rays, confetti, or written numbers.
- The generic main-menu, summary, and merge assets are explicit exceptions and may use trophies as requested by their individual prompts.

Rarity accent palettes:
- WHITE: warm ivory outline or rim, muted warm-gray lower shadow, and a restrained deep-sage edge where contrast is required.
- GREEN: fresh leaf-green outline or secondary shape with a deep-sage lower shadow.
- PURPLE: muted orchid-purple outline or secondary shape with a deep-plum lower shadow.
- GOLD: soft golden-yellow outline or secondary shape with a restrained amber lower shadow.
- RED: restrained coral-red outline or secondary shape with a deep-burgundy lower shadow.

Keep recognizable category base colors intact. Coins remain warm gold, Cattiva heads retain coral-pink and cream features, completed-order tokens remain warm cream with a deep-sage check, and route flags remain soft golden yellow. Apply rarity color mainly to the outline, rim, lower shadow, connecting stroke, or one secondary flat shape.

The #00FFFF background must remain perfectly uniform with no shadow, gradient, texture, reflection, floor plane, or lighting variation. Do not use cyan anywhere in the icon.

No words, letters, numbers, rarity labels, logo, frame, square tile, background scene, ornate gold trim, laurel, gem, crystal, decorative leaves, spark particles, magical glow, glossy 3D rendering, metallic reflection, photorealism, complex texture, watermark, multiple alternatives, grid layout, matrix layout, straight rows, equal spacing, identical copy-paste repetition, or rectangular tiled mass.
```

## 5. 素材与单项 Prompt

| # | 目标文件 | 用途 / 成就 | 设计 | 单项 Prompt |
|---:|---|---|---|---|
| 1 | `public/assets/ui/generated/achievement.png` | 主菜单“成就”入口 | 单个通用金色奖杯 | `Exactly one GOLD trophy, centered and front-facing, with one large simple five-point warm-cream star on its cup. Use a broad friendly silhouette matching the simplicity of the existing feature-station and instructions icons. This generic navigation icon is allowed to use a trophy.` |
| 2 | `public/assets/achievements/summary.png` | 成就页顶部总览 | 捣蛋猫奖杯与类别主体组合 | `One large GOLD trophy in the center with one accurate Cattiva head emblem on the cup, matching the supplied local portrait and paldex references. Surround it with exactly four small category symbols: one golden paw-imprint coin, one warm-cream completed-order token with a deep-sage check, one soft-golden finish flag, and one rounded six-tooth gear. Keep all five subjects separate and readable. Do not add a second floating character head.` |
| 3 | `public/assets/achievements/merge-10.png` | 初次粘合 | 1 个捣蛋猫奖杯，白色稀有度 | `Exactly one front-facing trophy with a WHITE ivory body and warm-gray lower shadow. Place one accurate coral-pink Cattiva head emblem directly on the trophy cup, matching the supplied local portrait and paldex references. The emblem is decoration on the cup, not a separate floating head. No two-into-one fusion diagram.` |
| 4 | `public/assets/achievements/merge-100.png` | 熟练拼装 | 3 个捣蛋猫奖杯，绿色稀有度 | `Exactly three front-facing trophies forming a natural hand-stacked triangular pile: two larger foreground trophies with one slightly smaller trophy raised behind them. Overlap the cups and handles slightly, vary scale by about 10%, and rotate them subtly so they do not look duplicated. Each cup has one accurate Cattiva head emblem. Use GREEN bodies and deep-sage lower shadows. No grid, equal spacing, fusion diagram, or floating head.` |
| 5 | `public/assets/achievements/merge-1000.png` | 千锤百炼 | 9 个捣蛋猫奖杯，金色稀有度 | `Exactly nine Cattiva-emblem trophies forming an irregular three-depth trophy mound, not a grid: three larger trophies anchor the lower foreground, four partially overlapping trophies fill the middle depth, and two smaller trophies rise at the back. Vary scale, height, rotation, and overlap so the silhouette becomes a compact trophy hill. Use GOLD bodies and amber lower shadows. Keep enough cup rims and handles visible to read as nine trophies. No rows, matrix, equal spacing, fusion arrows, or floating heads.` |
| 6 | `public/assets/achievements/merge-10000.png` | 万物归一 | 18 个捣蛋猫奖杯，红色稀有度 | `Exactly eighteen Cattiva-emblem trophies forming a tall, dense, irregular multi-layer trophy mountain. Use approximately six larger foreground trophies, seven overlapping middle-depth trophies, and five smaller raised background trophies, but stagger every position so no straight row is visible. Vary scale by about 12%, rotation within ±10 degrees, height, and occlusion. Use RED bodies with deep-burgundy lower shadows. The outer silhouette must feel abundant and overflowing, not rectangular. No grid, tiled pattern, equal spacing, fusion arrows, or floating heads.` |
| 7 | `public/assets/achievements/coins-100.png` | 叮当作响 | 1 枚金币，白色稀有度 | `Exactly one front-facing golden coin matching the existing coin icon: broad raised rim, recessed paw imprint, restrained amber lower-right thickness. Add only a WHITE rarity rim and warm-gray lower shadow. No medal, trophy, purse, chest, or extra coin.` |
| 8 | `public/assets/achievements/coins-1000.png` | 小有积蓄 | 3 枚金币，绿色稀有度 | `Exactly three golden paw-imprint coins in a natural hand-stacked pile: two larger foreground coins and one slightly smaller coin raised behind them, with subtle scale, angle, and overlap differences. Apply GREEN accents only to rims and lower shadows. No equal spacing, medal, trophy, purse, or chest.` |
| 9 | `public/assets/achievements/coins-10000.png` | 金币磁场 | 9 枚金币，紫色稀有度 | `Exactly nine golden paw-imprint coins forming an irregular three-depth coin mound. Use larger foreground coins, partially overlapped middle coins, and smaller raised background coins; vary angle, scale, height, and occlusion. The silhouette should feel like a small treasure heap, never a three-by-three matrix. Apply PURPLE accents to rims and lower shadows. No grid, equal spacing, medal, or trophy.` |
| 10 | `public/assets/achievements/coins-100000.png` | 行走金库 | 18 枚金币，金色稀有度 | `Exactly eighteen golden paw-imprint coins forming a rich, tall, irregular treasure pile with several staggered depth layers. Foreground coins are larger, background coins smaller; many overlap naturally while enough rims and paw marks remain visible to suggest the count. Use GOLD highlights and restrained amber shadows. No straight rows, matrix, chest, bag, medal, or trophy.` |
| 11 | `public/assets/achievements/coins-1000000.png` | 金色传说 | 约 99 枚金币，红色稀有度 | `An overflowing treasure hoard of approximately ninety-nine small golden paw-imprint coins. Build a broad irregular coin mountain with large foreground coins, multiple tightly overlapping middle layers, and much smaller raised background coins. The mass should feel almost impossibly full and too dense to count, while its outer silhouette remains naturally arched rather than rectangular. Use RED accents at the outer edge and deepest shadows. No tiled pattern, grid, bag, chest, medal, or trophy.` |
| 12 | `public/assets/achievements/orders-1.png` | 开张大吉 | 1 个订单完成标记，白色稀有度 | `Exactly one completed-order token matching the existing order-complete icon: one broad deep-sage check centered on one simple warm-cream circular disc. Add a WHITE rarity rim and warm-gray lower shadow. No medal, trophy, parchment, or text.` |
| 13 | `public/assets/achievements/orders-10.png` | 准时交付 | 3 个订单完成标记，绿色稀有度 | `Exactly three warm-cream completed-order tokens with deep-sage checks in a natural triangular pile: two larger foreground tokens and one slightly smaller raised token, with subtle rotation and overlap differences. Apply GREEN accents to rims and lower shadows. No equal spacing, medal, trophy, parchment, or text.` |
| 14 | `public/assets/achievements/orders-100.png` | 订单达人 | 9 个订单完成标记，紫色稀有度 | `Exactly nine completed-order tokens forming an irregular three-depth mound with varied scale, angle, height, and natural partial overlap. Keep enough check marks visible to communicate abundance, but never arrange them as a three-by-three matrix. Apply PURPLE accents to rims and lower shadows. No grid, medal, or trophy.` |
| 15 | `public/assets/achievements/orders-1000.png` | 公会支柱 | 18 个订单完成标记，金色稀有度 | `Exactly eighteen simplified completed-order tokens forming a tall, dense, irregular multi-layer heap. Use larger foreground tokens and progressively smaller background tokens, stagger positions, and vary rotation within ±10 degrees. Preserve a natural hill silhouette. Use GOLD rims and amber lower shadows. No straight rows, matrix, medal, trophy, document text, or decorative seal.` |
| 16 | `public/assets/achievements/orders-10000.png` | 永不打烊 | 约 99 个订单完成标记，红色稀有度 | `An overflowing heap of approximately ninety-nine tiny completed-order tokens with deep-sage checks. Build several depth layers with strong foreground-to-background scale falloff, dense natural overlap, varied angle, and an arched outer silhouette. The result should feel too numerous to count, never like a tiled checked pattern. Use RED accents around the mass and deepest shadows. No grid, medal, or trophy.` |
| 17 | `public/assets/achievements/pals-5.png` | 初见朋友 | 1 个捣蛋猫头像，白色稀有度 | `Exactly one flat simplified but identity-accurate Cattiva head copied from the supplied local portrait and paldex references: coral-pink face, tall pointed ears, three forehead tufts, three-pronged cheek fur on both sides, narrow pale-cyan eyes, tiny nose, and confident mischievous expression. Add a WHITE rarity outline and warm-gray lower shadow. No generic cat face, white muzzle, open mouth, medal, trophy, book, or frame.` |
| 18 | `public/assets/achievements/pals-20.png` | 生态笔记 | 3 个捣蛋猫头像，绿色稀有度 | `Exactly three identity-accurate Cattiva heads in a natural triangular pile, all matching the supplied local references. Use two slightly larger foreground heads and one smaller raised background head, with subtle scale, angle, and overlap differences. Preserve forehead tufts, cheek fur, and narrow pale-cyan eyes. Use GREEN outlines and deep-sage shadows. No equal spacing, generic cat or fox, white muzzle, open mouth, medal, trophy, book, or frame.` |
| 19 | `public/assets/achievements/pals-50.png` | 行走图鉴 | 9 个捣蛋猫头像，紫色稀有度 | `Exactly nine identity-accurate Cattiva heads forming an irregular three-depth crowd or mound, all matching the supplied local references. Use larger foreground heads, partially overlapped middle heads, and smaller raised background heads; vary angle, height, and scale while preserving Cattiva's defining silhouette and narrow pale-cyan eyes. Use PURPLE outlines and deep-plum shadows. No grid, generic cat or fox, white muzzle, open mouth, medal, trophy, book, or frame.` |
| 20 | `public/assets/achievements/routes-1.png` | 第一枚航标 | 1 面路线完成旗，白色稀有度 | `Exactly one simple route-complete flag matching the existing route-complete icon: one soft-golden flag on a short pole with one deep-sage check. Add a WHITE rarity edge and warm-gray lower shadow. No medal, trophy, map, terrain, or landmarks.` |
| 21 | `public/assets/achievements/routes-5.png` | 半岛通 | 3 面路线完成旗，紫色稀有度 | `Exactly three soft-golden route-complete flags planted as a natural staggered cluster: two larger foreground flags and one smaller raised background flag, with different pole angles, heights, and slight overlap. Apply PURPLE accents to edges, poles, and lower shadows. No equal spacing, medal, trophy, map, terrain, or landmarks.` |
| 22 | `public/assets/achievements/routes-10.png` | 世界树来信 | 9 面路线完成旗，金色稀有度 | `Exactly nine simplified route-complete flags forming an irregular expedition thicket with three depth layers. Vary pole angle, flag height, scale, and overlap so the flags feel planted naturally across a compact hill silhouette, never a three-by-three matrix. Each flag is soft golden yellow with one deep-sage check. Use GOLD highlights and amber shadows. No grid, medal, trophy, tree, map, island, or landscape.` |
| 23 | `public/assets/achievements/tier-4.png` | 稀有闪光 | 捣蛋猫徽记＋1 颗星，绿色稀有度 | `One identity-accurate simplified Cattiva head crest matching the supplied local portrait and paldex references, with exactly one large five-point star beside it. Preserve the forehead tufts, cheek fur, and narrow pale-cyan eyes. Use a GREEN rarity outline and deep-sage lower shadow. No generic cat or fox, medal, trophy, crown, rays, or extra stars.` |
| 24 | `public/assets/achievements/tier-6.png` | 传说现身 | 捣蛋猫徽记＋3 颗星，紫色稀有度 | `One identity-accurate Cattiva head crest matching the supplied local references, with exactly three five-point stars placed in an asymmetrical but balanced depth arc. Vary star scale, angle, and distance so they feel naturally orbiting rather than equally spaced. Preserve Cattiva's forehead tufts, cheek fur, and narrow pale-cyan eyes. Use PURPLE outlines and deep-plum shadows. No generic cat or fox, grid, medal, trophy, crown, rays, or extra stars.` |
| 25 | `public/assets/achievements/tier-7.png` | 神话落地 | 捣蛋猫徽记＋9 颗星，金色稀有度 | `One identity-accurate Cattiva head crest matching the supplied local references, surrounded by exactly nine five-point stars in an irregular layered halo. Use varied star sizes, angles, distances, and slight overlap to create depth; avoid a perfect ring or matrix while maintaining a balanced silhouette. Preserve Cattiva's forehead tufts, cheek fur, and narrow pale-cyan eyes. Use GOLD highlights and amber shadows. No generic cat or fox, grid, medal, trophy, crown, rays, or extra stars.` |
| 26 | `public/assets/achievements/upgrades-5.png` | 工坊学徒 | 1 个齿轮，绿色稀有度 | `Exactly one plain rounded six-tooth gear inspired by the existing feature-station icon. Use a warm-cream base with GREEN rarity faces and a deep-sage lower shadow. No medal, trophy, flask, wrench, hammer, or extra mechanical detail.` |
| 27 | `public/assets/achievements/upgrades-15.png` | 工程狂热 | 3 个齿轮，紫色稀有度 | `Exactly three rounded six-tooth gears interlocked in a natural triangular mechanical cluster. Use two larger foreground gears and one slightly smaller raised gear, with varied rotation, scale, and overlap so their teeth visibly mesh. Use warm-cream bases with PURPLE faces and deep-plum shadows. No equal spacing, medal, trophy, flask, wrench, or hammer.` |
| 28 | `public/assets/achievements/upgrades-30.png` | 满配大师 | 9 个齿轮，红色稀有度 | `Exactly nine simplified rounded six-tooth gears forming an irregular multi-depth machinery mound. Vary gear scale and rotation, interlock neighboring teeth, partially overlap depth layers, and form a compact arched silhouette rather than a three-by-three matrix. Use warm-cream bases with RED faces and deep-burgundy shadows. No grid, medal, trophy, flask, wrench, hammer, or rectangular machinery panel.` |

## 6. 明确不生成的重复素材

| 项目 | 处理方式 | 原因 |
|---|---|---|
| `*-locked.png` | 不生成 | 使用 CSS 灰度、透明度和现有锁标覆盖 |
| Toast 专用图标 | 不生成 | 与对应成就复用同一 PNG |
| DEV 工具专用图标 | 不生成 | 与对应成就复用同一 PNG |
| 多语言版本 | 不生成 | 图片中不包含文字 |
| 数值版本 | 不生成 | 数量由对应类别主体的实际个数或密集程度表达 |

## 7. 第二版生成结果

1. 已生成并接入完整的 28 张素材，包括主菜单入口、成就总览与 26 个具体成就图标。
2. 具体成就使用对应类别主体；仅主菜单入口、总览和合成系列按规则使用奖杯。
3. 数量系列已按 `1/3/9/18/约99` 表达，并采用前大后小、错位遮挡、轮廓不规则的多层堆叠；没有使用网格或等距队列。
4. 图片中没有绘制数字、文字或稀有度名称，数量由主体个数和堆叠密度表达。
5. 稀有度通过轮廓、底部阴影或第二色表达，金币、捣蛋猫等主体保留自然基础配色。
6. 所有图标均为 512×512 RGBA 透明 PNG，无方形底板，由页面 CSS 提供按钮底板。
