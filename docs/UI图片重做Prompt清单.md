# UI 图片重做 Prompt 清单（第三版执行稿）

> 状态：首轮 17 张图片已完成；根据第二轮页面反馈，又使用 GPT-Image-2 重做首页四个功能图标与继续游戏图标，并统一底部三个技能按钮的代码底座。
>
> 本轮范围：16 张当前实际使用的普通 UI PNG，加上 1 张游戏图标。明确不处理帕鲁球、地图图片、帕鲁肖像和未知帕鲁占位图。
>
> `map-locked.png` 虽然文件名包含 `map`，实际只是地图卡上的通用锁定状态 icon，不属于地图图片，因此仍保留在普通 UI icon 清单中。

## 1. 已锁定的设计原则

1. **简单优先。** 每张普通 UI icon 只表达一个动作或功能，优先采用其他游戏和应用中已经通用的符号。
2. **不为了“帕鲁感”强行加入角色。** 捣蛋猫只出现在明确需要表达角色语义的 `paldex.png` 与 `merge-path.png`；其他控制、技能、说明和流程 icon 均不出现帕鲁。
3. **游戏图标是唯一角色例外。** `game-icon.png` 使用空涡龙，并保留现有游戏图标中空涡龙的神态、比例和动态效果，仅重做整体美术语言与背景。
4. **不添加虚构装置。** 任何 icon 都不加入蓝色能量盘、宝石、晶体、复杂机关或无功能意义的装饰。
5. **通用控制保持通用。** 返回就是单色左箭头，刷新就是单色刷新箭头，设置就是单色齿轮。
6. **订单完成保持单文件。** `order-complete.png` 不拆分，继续兼容统计图标与订单 HUD 背景两种用途。
7. **统一透明底。** 所有输出均使用透明背景，并保留约 11% 的四周安全区。

## 2. 输入参考图

| 使用范围 | 参考图片 | 用法 |
|---|---|---|
| 全部 17 张 | `/Users/rentao/Downloads/美术风格参考.png` | 只参考清新、明亮、自然、低细节、柔和色块的整体语言 |
| `paldex.png`、`merge-path.png` | `public/assets/pals/cattiva/portrait.png` | 只参考捣蛋猫的粉色、尖耳和脸部识别特征 |
| 仅 `game-icon.png` | `public/assets/branding/game-icon.png` | 只参考现有空涡龙的构图、神态、比例和动态感，不参考金色门框、晶体、木牌与文字 |
| 仅 `game-icon.png` | `public/assets/pals/jetragon/portrait.png` | 校准空涡龙的头部、角翼、身体配色与角色身份 |

现有普通 UI 图片只用于确认功能含义，不作为美术风格参考。

## 3. 普通 UI Icon 统一母 Prompt

下表中的 16 个普通 UI icon 均使用这段母 Prompt，再拼接各自的单项 Prompt。

```text
Create exactly one square 2D mobile-game UI icon, 1024×1024 PNG, with a fully transparent background. Match the supplied style reference through its fresh pastoral mood, soft natural palette, clean flat color shapes, and low-detail friendly appearance. Use one dominant silhouette and normally only one or two main colors chosen from deep sage green, warm cream, soft golden yellow, muted sky blue, or restrained coral pink. Use flat vector-like forms, rounded corners where appropriate, clean edges, and no more than one very subtle flat shadow.

Center the icon, let the visible shape occupy about 78% of the canvas, and keep at least 11% transparent safe padding on every side. The meaning must remain obvious at 20–44 px. For common controls, use the familiar standard app/game symbol without inventing a themed mechanism or adding a character.

No words, letters, numbers, logo, frame, square tile, background scene, decorative cutouts, unnecessary inner color blocks, blue energy disc, ornate gold trim, carved wood, metal parts, rivets, gems, crystals, laurels, decorative leaves, ribbons, spark particles, magical explosion, glossy 3D rendering, metallic reflection, photorealism, complex texture, or tiny details. Do not place multiple alternatives in one image.
```

### 普通 UI Icon 输出验收

| 项目 | 要求 |
|---|---|
| 原始输出 | 1024×1024 PNG，透明背景 |
| 游戏文件 | 审核后缩放为 512×512 PNG，沿用现有文件名 |
| 构图 | 单主体、居中、轮廓完整、四周约 11% 透明安全区 |
| 小尺寸 | 在 20 px、24 px、32 px、44 px、72 px 检查辨识度 |
| 复杂度 | 普通控制尽量单色；其他 icon 原则上不超过两个主色 |
| 一致性 | 统一轮廓粗细、留白比例、色彩饱和度与轻微阴影方向 |

## 4. 当前实际使用的普通 UI 图片（16 张）

| # | 当前文件 | 当前用途 / 最小显示尺寸 | 重做设计 | 单项 Prompt |
|---:|---|---|---|---|
| 1 | `public/assets/ui/generated/back.png` | 各二级页面返回按钮，约 36 px | 单色标准左箭头 | `A plain standard left-pointing arrow in one solid deep-sage color. Use one thick continuous arrow silhouette with balanced proportions. No curve, return-loop shape, cutout, inner color, character, leaf, border, or decoration.` |
| 2 | `public/assets/ui/generated/coin.png` | 首页/局内货币、奖励飞行动画，最小 15 px | 轻立体金色圆币，中心为下凹爪印 | `Preserve one front-facing circular golden coin with a centered paw symbol. Add a broad raised outer rim, a restrained darker-amber thickness along the bottom and lower-right edge, and turn the paw into a simple recessed deep-amber imprint. Use only three warm gold tones and one broad upper-left highlight. No text, sparkle, shine streak, gem, ornate engraving, extra symbol, second coin, or cast shadow.` |
| 3 | `public/assets/ui/generated/feature-station.png` | 主菜单“功能台”、功能台页头，约 48–56 px | 烧瓶＋小齿轮 | `One large laboratory flask with one small gear tucked at its lower-right. Use exactly three colors: warm cream flask, deep-sage liquid, muted coral gear. Bold rounded shapes, no bubbles, no hammer, no wrench, no Pal sphere, no energy core, no glow, no extra parts.` |
| 4 | `public/assets/ui/generated/instructions.png` | 主菜单“玩法说明”，约 56 px | 打开的说明书＋问号 | `One symmetrical open warm-cream manual with one large muted-coral question mark centered across the pages and a simple deep-sage cover block. Use broad shapes only. No page text, page lines, Pal, controller, cursor, decoration, glow, or extra marks.` |
| 5 | `public/assets/ui/generated/launcher.png` | 局内底部发射台主框，约 120 px | 简单 Y 形弹弓轮廓 | `A simple front-facing Y-shaped slingshot icon. Use one broad warm-cream slingshot silhouette and one short restrained coral band between the two arms. Keep the middle open for the separately rendered character preview. No circular cradle, energy disc, pedestal, wood grain, metal, bolts, gems, leaves, or decoration.` |
| 6 | `public/assets/ui/generated/map-locked.png` | 地图卡锁定状态角标，20 px | 单色标准挂锁 | `A plain standard closed-padlock icon in one solid warm-cream color. Use a thick rounded shackle and a simple solid body. Optimize for 20 px. No map shape, keyhole color insert, chain, bevel, shadow detail, gold material, character, or decoration.` |
| 7 | `public/assets/ui/generated/merge-path.png` | 主菜单及局内“合成路径”，约 38–56 px | 两只小捣蛋猫汇聚为一只大捣蛋猫 | `Two small simplified deep-sage Cattiva head silhouettes on the left converge through two short warm-cream inward strokes into one clearly larger coral Cattiva head silhouette on the right. Use only ears and cheek tufts for recognition. No Y-shaped path, footprints, paws, map line, arrow, plus sign, equal sign, nodes, glow, or decoration.` |
| 8 | `public/assets/ui/generated/next-pal.png` | 发射台“刷新下一个”，27 px | 单色标准刷新箭头 | `A plain standard refresh icon made from one thick circular arrow in one solid warm-cream color. Keep the center completely empty. No character, second object, inner badge, ring decoration, motion particles, leaf, border, or extra detail.` |
| 9 | `public/assets/ui/generated/order-complete.png` | 完成订单统计；同时淡化铺在订单 HUD 背景，最小 38 px | 奶油色圆底上的绿色对勾 | `A familiar completion icon: one large deep-sage check mark centered on one simple warm-cream circular disc. Keep both shapes broad and quiet so the same image also works when enlarged and faded as the existing order HUD background. No task card, parchment, paw print, text line, ribbon, medal, seal, decorative corner, or border.` |
| 10 | `public/assets/ui/generated/paldex.png` | 主菜单“帕鲁图鉴”，约 56 px | 简单书本，封面为捣蛋猫头像 | `A simple closed field-guide book viewed almost straight-on. Use one solid mint-green rounded book shape. On the cover place one large, flat, highly simplified Cattiva face: coral-pink cat-like head, two pointed ears, tiny side cheek tufts, and only two small cyan eye shapes. The face is the only cover mark. No full character, detailed fur, title, bookmark, strap, page tabs, metal corners, gem, border, or extra decoration.` |
| 11 | `public/assets/ui/generated/route-complete.png` | 功能台“完成路线”统计，约 48 px | 柔黄终点旗与深绿对勾 | `A plain route-complete symbol: one simple soft-golden yellow flag on a short pole with one small deep-sage green check mark centered inside the flag. Use broad flat shapes. No map, path, terrain, scroll, medal, landmarks, trees, route dots, character, border, or decoration.` |
| 12 | `public/assets/ui/generated/settings.png` | 首页设置按钮、设置页头，约 38 px | 柔黄色单色标准齿轮 | `A plain standard six-tooth settings gear pictogram in one solid soft-golden yellow color. Use broad rounded teeth and a clean balanced silhouette. Do not add a separate center disc, cream center, second color, screw, secondary gear, rim, highlight, character, or decoration.` |
| 13 | `public/assets/ui/generated/skill-magnet.png` | 局内左技能、功能台升级，47–72 px | 简单 U 形磁铁 | `A plain upright U-shaped magnet icon with a restrained coral-red body and two warm-cream tips. Use thick rounded forms and a centered symmetrical silhouette. No character, objects being pulled, motion line, lightning, circle, badge, metal shine, particles, or decoration.` |
| 14 | `public/assets/ui/generated/skill-shockwave.png` | 局内“升空气流”技能；亦用于两个功能台升级，47–72 px | 三条简单上升气流线 | `Three broad upward-curving airflow strokes in one solid muted-sky-blue color, arranged symmetrically while leaving the central 32% visually open for the upward-arrow glyph already overlaid by the game UI. No circle, ring, energy disc, arrow, paw print, explosion, starburst, glow, particles, creature, badge, or border.` |
| 15 | `public/assets/ui/generated/skill-upgrade.png` | 功能台购买升级按钮，最小 23 px | 单色标准向上箭头 | `A plain standard upward-pointing arrow in one solid soft-golden color. Use one thick continuous silhouette and optimize it for 23 px. No base, paw print, crystal, ray, laurel, pedestal, badge, spark, secondary arrow, or decoration.` |
| 16 | `public/assets/ui/generated/start-merge.png` | 首页主 CTA、地图进入按钮，最小 28 px | 粗圆右箭头＋两条速度线 | `One extremely simple thick rounded warm-cream right arrow indicating continue or enter game, with only two short pale-yellow horizontal speed strokes behind it. No Pal, Pal sphere, converging arrows, center dot, circle, energy disc, glow, sparkles, or decoration.` |

## 5. 游戏图标（空涡龙例外）

`game-icon.png` 不使用普通 UI 母 Prompt，而使用下面这段完整 Prompt。它仍遵守透明背景与约 11% 安全区。

| # | 当前文件 | 当前用途 | 重做方向 | 完整 Prompt |
|---:|---|---|---|---|
| 17 | `public/assets/branding/game-icon.png` | 首页品牌图、favicon、Web App 图标与 SEO 图 | 保留现有空涡龙的动态感，移除复杂门框、晶体、木牌和标题，以参考图的清新自然色块重做 | `Create exactly one square game icon, 1024×1024 PNG, with a fully transparent background. Use the supplied current game icon only to preserve Jetragon's confident expression, recognizable proportions, three-quarter pose, and strong dynamic presence. Use the supplied Jetragon portrait to keep the correct cyan body, white underside, dark navy head armor and long horn-like wings with restrained coral markings. Simplify the character rendering into clean low-detail color planes with soft edges, matching the fresh, bright, natural visual language of the supplied style reference. Keep Jetragon as the single dominant subject, centered and occupying about 74% of the canvas. Behind the character place only one large flat pale-yellow sun circle and one low sage-green ground curve; keep everything outside these simple shapes transparent. Maintain at least 11% transparent safe padding on every side. No PawCraft text, Chinese title, letters, logo plaque, gate, arch, crystal, gem, wood sign, paw ornaments, decorative border, frame, particle effects, dramatic glow, metallic gold, glossy 3D material, photorealism, or dense background detail. Do not change Jetragon into Cattiva or any other Pal.` |

## 6. 明确不计入本次修改的素材

| 项目 | 结论 | 原因 |
|---|---|---|
| `public/assets/spheres/**` | 排除 | 全部帕鲁球图片不计入本次修改 |
| `public/assets/ui/generated/map.png` | 排除 | 地图图片不计入本次修改；并且当前代码没有引用该文件 |
| 地图场景、地图色块与关卡环境视觉 | 排除 | 地图类视觉不属于本次 UI icon 重做范围 |
| `public/assets/pals/**` | 排除 | 帕鲁角色肖像与图集不修改；只作为 `paldex.png` 和 `game-icon.png` 的角色参考输入 |
| `public/assets/ui/unknown-pal.svg` | 排除 | 未发现帕鲁占位图不计入本次修改 |
| `SoundIcon` | 排除 | `src/App.tsx` 内联 SVG，不是独立图片素材，且当前已经足够简洁 |
| 暂停 `Ⅱ`、关闭 `×`、路径 `›`、升空 `↑` | 排除 | 由文字或字形直接绘制，不是图片素材 |
| 按钮底板、菜单卡片、页面背景 | 排除 | 当前由 CSS 颜色、圆角、阴影和渐变绘制，没有独立图片 |

## 7. 本版已落实的修改意见

- 删除全部 10 张帕鲁球 prompt，不再建议同批重做。
- 地图图片不进入清单。
- 新增游戏图标 prompt，并明确使用空涡龙，不使用捣蛋猫。
- 返回按钮改成纯单色左箭头，删除镂空和装饰。
- 功能台由锤子＋扳手改为烧瓶＋齿轮，明确表达研究与升级。
- 发射台删除圆形承托盘，只保留简单弹弓。
- 合成路径改为“两只小捣蛋猫汇聚成一只大捣蛋猫”，删除脚印、Y 形路径、路线节点与导航语义。
- 刷新按钮只保留标准刷新箭头。
- 设置按钮改为柔黄色单色标准齿轮，不加入奶油色中心块；已验证可同时用于首页深底和设置页浅底。
- 完成路线改为柔黄旗面与深绿对勾，确保在功能台深绿色统计栏中清晰可见。
- `order-complete.png` 保持单文件，不拆分，继续兼容现有订单效果。
- 首页玩法说明改为书本＋问号；继续游戏改为粗圆右箭头，不再使用向中心合并的符号。
- 捣蛋猫只用于帕鲁图鉴封面与明确要求角色合成语义的合成路径，其他普通 UI icon 不出现帕鲁。
- 所有 17 张图片继续采用透明背景与约 11% 安全区。

## 8. 代码盘点依据

- UI PNG 根目录与渲染组件：`src/App.tsx` 中的 `UI_ASSET_ROOT` / `UiIcon`。
- 16 张现用普通 UI PNG：`src/App.tsx` 的静态 `UiIcon` 调用及功能台升级的动态名称映射。
- `order-complete.png` 的双重使用：`src/App.tsx` 的统计图标，以及 `src/AppGame.css` 的订单 HUD 背景。
- 游戏图标使用位置：`src/App.tsx`、`index.html`、`public/site.webmanifest` 与 `vite.config.ts`。
- `map.png`：文件存在，但代码全局检索无引用。

## 9. 生成与验收记录

- 生成方式：Codex 内置 `image_gen`，GPT-Image-2；每张素材独立生成。
- 透明处理：生成纯色色键源图后，使用 imagegen 官方色键辅助脚本生成 alpha，再统一缩放为 512×512 PNG。
- 安全区：根据 alpha 可见边界归一化，主体最大边占画布 78%；17 张素材均通过约 11% 安全区与透明四角检查。
- 小尺寸检查：生成 44 px 拼版，16 张普通 UI icon 均保持清晰语义。
- 页面检查：在 390×844 手机视口检查首页、功能台、局内 HUD 与设置页；浏览器控制台无警告或错误。
- 对比度修正：页面检查后，将 `settings.png` 改为柔黄、`route-complete.png` 改为柔黄旗面与深绿对勾、`merge-path.png` 改为珊瑚粉。
- 排除项验证：`map.png` 与备份 SHA-256 完全一致；`public/assets/spheres/**` 无文件改动。
- 工程验证：TypeScript 检查通过，Vite 构建通过。
- 单元测试：111/112 通过；唯一失败为 `src/simulation/physicsSoak.test.ts` 的既有随机物理浸泡阈值（边界恢复次数），与本次图片素材无关，单独重跑结果一致。
- 原素材备份：`artifacts/ui-original-backup/`。
- 生成总览：`artifacts/ui-generated-contact-sheet.png` 与 `artifacts/ui-generated-small-size-sheet.png`。
- 第二轮重做源图、透明图和归一化图：`artifacts/ui-v2/`；总览为 `artifacts/ui-v2/contact-sheet.png`。
- 第三轮金币源图、透明图和归一化图：`artifacts/ui-v3/`；金币增加外圈倒角、底部厚度与下凹爪印。
