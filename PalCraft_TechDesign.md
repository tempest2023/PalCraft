# PalCraft 技术设计

> 文档版本：v2.0<br>
> 更新日期：2026-07-17<br>
> 适用项目：`PalCraft/`<br>
> 文档目标：定义产品核心玩法及其可实现、可扩展、可测试的程序设计

---

## 1. 文档范围

PalCraft 是一款以二维物理碰撞、同级合成、订单交付和局内成长为核心的轻量休闲游戏。玩家拖拽并投掷帕鲁球，在平面棋盘中生成帕鲁；两个同路线、同等级的帕鲁发生有效接触后合成为下一等级。玩家可以交付指定帕鲁获得金币，并通过技能改变投掷、合成和棋盘整理方式。

本设计回答以下工程问题：

- 帕鲁 3D 模型和 2D 贴图从哪里获得，如何加工、校验和加载。
- 如何用视觉层、物理布局、环境机制和路线池构造可扩展的多场地系统。
- 如何让合成路线从少量手写配置扩展到大量可维护内容。
- 如何用不同 Schema 隔离外部数据、策划配置、运行时对象、存档和事件。
- 如何从可验证的 MVP 逐步扩展到完整产品，而不提前建设未被玩法证明的系统。
- 投掷、物理、合成、订单、技能、存档和渲染如何协作。

本文不包含商店发布流程、发行计划、CI/CD 平台矩阵、签名打包步骤或工期估算。它们应分别维护在发布与项目管理文档中。

### 1.1 当前代码基线

`PalCraft/` 已形成可运行的纵向切片：React 19 负责调查图、订单、研究台、教程和设置界面；Three.js 与 Matter.js 负责二维渲染、固定步长物理、投掷、合成、场地机制和表现反馈；Zustand 负责低频 UI 状态；Zod 负责内容、素材清单、Profile 和 Run Save 校验。当前内容包括 8 个场地、16 个布局变体、6 条七阶路线、多订单、永久升级和断点续玩，并可构建为浏览器版本与 Tauri 桌面程序。固定路线和生成候选均通过 Pal/Route Authoring Schema 编译成同一种运行时路线；Scene Authoring 通过编译器解析显式/标签路线策略、布局和传感器交叉引用。固定 Seed 模拟会批量比较 54 个批准的场地/布局/路线组合，开发 HUD 可读取 FPS、Tick、物理耗时、刚体、Draw Calls、RNG、布局 ID 和最近领域事件。

当前版本已通过 Palworld Wiki MediaWiki API 导入 24 个 512×512 透明游戏图标，覆盖现有固定路线和候选路线角色。同步脚本优先获取 `<Pal name> icon.png`，主图只在图标缺失时回退，避免把带背景的宣传截图当作运行贴图。Asset Manifest 保存来源页、上游 SHA-1、本地 SHA-256 和尺寸；若本地素材缺失，程序生成的 2D 占位贴图仍作为安全回退。以后替换为官方模型派生图或 Pal DB 贴图不会改变物理、合成和产品逻辑。

### 1.2 MVP 技术选择

| 职责 | 选择 | 说明 |
|---|---|---|
| 应用与 HUD | React + TypeScript | 菜单、订单、金币、技能、设置 |
| 实时渲染 | Three.js | MVP 使用正交相机和 2D 平面贴图，保留升级 3D 表现的能力 |
| 二维物理 | Matter.js | 刚体、碰撞、传感器、睡眠 |
| UI 状态 | Zustand | 只保存低频、可订阅的界面状态 |
| 配置校验 | Zod | 外部数据和 JSON 配置进入程序时校验；类型由 Schema 推导 |
| 本地容器 | Tauri 2 | Web 先行开发，共享同一 TypeScript 游戏核心 |
| 测试 | Vitest + Playwright | 规则测试、固定种子模拟和关键交互测试 |

MVP 不需要后端、账号、多人同步、排行榜、在线配置中心或逐帧 Rust 通信。

---

## 2. 产品规则与完成条件

### 2.1 核心循环

```text
选择场地并确定兼容路线
→ 瞄准并投掷帕鲁球
→ 生成当前路线中的低等级帕鲁
→ 物理碰撞改变棋盘布局
→ 同等级帕鲁合成
→ 交付订单获得金币
→ 使用技能提高控制能力
→ 合成路线终点帕鲁并完成本局目标
```

### 2.2 产品约束

1. 玩家必须能理解下一只将生成什么，以及当前订单需要什么。
2. 高等级帕鲁应带来更高价值，同时占用更多棋盘空间、更加难以推动。
3. 路线差异不能只换图片；体型、质量、摩擦、生成权重或奖励至少有一项形成可感知差异。
4. 随机性必须由种子驱动，以便复现问题、重放模拟和验证平衡。
5. 订单不能要求当前局理论上无法得到的帕鲁。
6. 合成结果必须确定：一个实体在同一物理 Tick 内最多参与一次合成。

### 2.3 一局的状态

```ts
type RunPhase =
  | "loading"
  | "ready"
  | "aiming"
  | "resolving"
  | "paused"
  | "overload"
  | "completed";
```

当前 `RunPhaseState` 是单局阶段的唯一状态机。输入命令、Pointer 瞄准、固定步长推进、手动暂停、WebGL 恢复、过载回收和终点完成都通过受限转换改变阶段，不再用 `started/paused/aiming` 等可互相矛盾的布尔组合表达运行状态。

完成条件是生成当前路线最后一级帕鲁并完成终局反馈。棋盘过载在 MVP 中使用可恢复惩罚，例如暂停生成、扣除金币或提供整理机会；传统 Game Over 可作为后续模式规则，不写死在核心引擎中。

---

## 3. 技术架构：保持小而清晰

不为 MVP 建立复杂的分层框架。程序只保留四个清晰边界：

```text
React UI
  ↕ 只读快照与命令
GameSession（规则编排）
  ↕
World（Matter.js） + Renderer（Three.js）
  ↕
ContentRepository / SaveRepository（经 Schema 校验的数据）
```

- `GameSession` 是单局入口，拥有随机数、实体注册表、系统更新顺序和事件总线。
- `World` 只负责物理；`Renderer` 只负责可视对象，不包含胜负、订单或经济规则。
- React 不持有逐帧坐标。HUD 通过低频快照或事件更新。
- Tauri 只提供存储、震动等低频设备能力；游戏规则可在浏览器中独立运行和测试。

当前 `GameSession` 通过构造参数接收 `RunRepository` 和 `FeedbackPort`，核心模块不再导入 Web/Tauri 持久化或音效/触觉实现。React 的 `GameBoard` 负责组合已校验的 Run Save Repository 与平台反馈适配器；替换平台实现不会修改物理、合成或订单代码。

建议目录随功能实际出现再创建：

```text
PalCraft/src/
├── app/                 # React 入口、路由、HUD
├── game/
│   ├── GameSession.ts
│   ├── loop/            # 固定步长与系统执行顺序
│   ├── entities/        # Pal、PalBall、传感器
│   ├── systems/         # throw、merge、order、skill、overload
│   ├── physics/         # Matter world 与碰撞适配
│   └── rendering/       # Three scene、相机、材质、特效
├── content/
│   ├── schemas/         # Authoring/Runtime/Asset Schema
│   ├── compiler/        # 内容规范化、路线生成和校验
│   └── generated/       # 构建产物，不人工编辑
├── persistence/         # Save Schema、迁移和 Repository
├── platform/            # Web/Tauri 设备能力适配
└── tests/
```

不要在尚无第二种实现时创建通用基类，也不要把每个函数包装成 Service。以可替换的 I/O 边界和纯规则函数作为扩展点。

---

## 4. 帕鲁 3D 模型与 2D 贴图

### 4.1 已确认的素材权限与来源

项目已获得帕鲁官方授权，可开发相关小游戏和创意工坊 MOD。项目可以直接获取并使用官方游戏内已开放的模型、贴图等资源，以及第三方 Pal DB、Pal Wiki 提供的开放资源。技术实现不再把授权状态作为待确认风险，而把重点放在素材导入、格式规范、版本同步和运行性能上。

素材来源按用途分为三类：

1. **官方游戏内开放资源**：3D 模型、骨骼、动画、原始贴图和必要的音频，是角色视觉资产的首选来源。
2. **Pal DB / Pal Wiki 开放资源**：角色 ID、名称、属性、图鉴信息、图标、立绘或其他可直接使用的内容，用于补充官方资源和生成策划数据。
3. **内部派生资源**：由上述资源生成的 2D 透明角色图、缩略图、纹理图集、LOD 和压缩音频。

获取发生在开发/构建阶段，游戏运行时不直接抓取或热链第三方网站：

```text
官方开放资源目录 ──→ FModel 导出 PSK/PNG ─────────┐
Pal DB / Wiki ──────→ sync-community-assets.ts ───┼─→ Source Snapshot
内部补充配置 ───────→ normalize-pal-ids.ts ───────┘
                                                     ↓
                                      内容编译、资产加工与构建校验
```

同步脚本把取得的内容固化到版本化快照中，记录原始 ID、来源位置、上游版本、导入时间和哈希。运行时只加载随应用发布的本地资产，避免第三方站点更新、网络不可用、CORS 或 URL 变化影响游戏启动。

当多个来源提供同一字段时，官方资源优先；Pal DB/Wiki 用于补齐缺失元数据。所有来源通过稳定的内部 `speciesId` 映射，业务代码不直接依赖各站点的 URL、文件名或临时 ID。

### 4.2 生产素材规范

每个可用角色必须交付一个资产包：

```text
content-src/pals/<speciesId>/
├── model.glb                 # 可选；规范朝向、比例和原点
├── textures/                 # 可选；baseColor/normal/ORM
├── portrait-source.png       # 透明背景高分辨率母图
├── source.json               # 来源类型、上游 ID、版本、导入时间与派生关系
└── asset.meta.json           # 版本、裁切、锚点和碰撞建议
```

3D 交付约束：

- 运行格式统一为 glTF 2.0 二进制 `.glb`。
- 单位、前向轴、脚底原点和默认姿态在导入工具中统一，不由业务代码逐个修正。
- 纹理尺寸、三角面数量、骨骼数量和动画名称设预算并由脚本检查。
- 需要实时 3D 时生成移动端 LOD；MVP 不加载未使用的 3D 模型。

2D 交付约束：

- 母图保留透明 PNG；运行时生成 WebP，必要时提供 PNG 回退。
- 所有角色使用统一画布、视角、光照、留白和脚底锚点。
- 透明边缘做预乘 Alpha/边缘扩色处理，避免纹理图集出现黑边。
- 碰撞半径不从透明画布尺寸直接推断，而由规范化轮廓或人工校准值产生。

### 4.3 从 3D 批量生成 2D

取得官方开放 3D 模型后，2D 游戏贴图优先由自动渲染管线生成，避免每条路线单独手工裁图。官方游戏资源的实际离线入口是使用 FModel 搜索 `SK_<PalCodeName>`，从角色文件夹分别导出 Models（PSK/PSKX）与 Textures（PNG）；`models:stage-fmodel` 使用当前 24 个角色的内部代号映射整理来源目录，并在缺失预期角色时阻断批处理。随后 Blender 通过 `io_scene_psk_psa` 插件导入 PSK，也可直接读取已有 FBX、GLB 或 glTF：

```text
FModel PSK/PNG 或已有 FBX/glTF
→ 统一脚底原点、角色高度、朝向与材质
→ 输出规范化 GLB
→ Blender/离线渲染脚本加载标准场景
→ 应用统一相机、姿态、灯光和描边
→ 输出透明 RGBA 母图
→ 裁切并记录 visualBounds 与 anchor
→ 生成多分辨率 WebP
→ 打包纹理图集及 Asset Manifest
```

当前仓库已经实现上述管线的可执行工具，但尚未收到实际 PSK/FBX/glTF 源文件，运行环境也未安装 Blender，因此不会把“官方模型已转换”列为完成项。`models:stage-fmodel` 按 24 个内部代号定位 FModel 输出并保留同目录纹理与来源元数据；`models:render` 可安装指定的 PSK 插件，在 Blender 4.x 无头模式中导入 PSK/PSKX、FBX、GLB 或 glTF，统一高度与脚底原点、补接可识别的 Base Color/Alpha 贴图，输出规范化 GLB，再按包围盒设置正交相机、三点布光并生成透明 512×512 RGBA 肖像。`models:inspect` 解析产出的 GLB 2.0 JSON Chunk 或文本 glTF，统计文件体积、三角面、节点、网格、材质、纹理、骨骼和动画并执行预算门禁；统一素材导入器会再次检查并把指标写入 Manifest。导入完成后会自动运行 `assets:build-runtime`，使用 Pillow 将全部透明母图打包为 128/256 两档带 Alpha 的 WebP 图集。

产物示例：

```text
PalCraft/public/assets/pals/
├── texture-atlas-128.webp
├── texture-atlas-256.webp
├── texture-atlas.json
├── <speciesId>/portrait.png
└── asset-manifest.json
```

若 Pal DB/Wiki 已提供适合直接使用的 2D 图，则从 `portrait-source.png` 开始执行裁切、缩放和图集步骤。运行时优先读取 `texture-atlas.json`，按设备像素比选择一张图集并用 UV 索引显示角色；图集缺失、损坏或缺少某个角色时，再读取 `asset-manifest.json` 的单图，最后回退到程序生成贴图。业务代码不关心贴图来自 3D 渲染还是第三方 2D 资源。

当前可执行同步命令为 `bun run assets:fetch-wiki`。它通过 MediaWiki API 一次解析 24 个角色的透明图标、版本和来源页，下载到临时目录后调用统一导入器，最后删除临时文件。运行时不访问 Wiki。

### 4.4 资产 Schema 与构建门禁

```ts
const AssetManifestEntrySchema = z.object({
  speciesId: z.string().min(1),
  revision: z.string().min(1),
  texture: z.object({
    url: z.string(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    anchor: z.tuple([z.number(), z.number()]),
    visualBounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  }),
  model: z.object({
    url: z.string(),
    lods: z.array(z.string()).default([]),
  }).optional(),
  sourceRef: z.string().min(1),
  contentHash: z.string().min(1),
});
```

构建在以下情况失败：文件缺失、哈希不匹配、ID 重复、运行贴图超过预算、路线引用无素材、缺少 `sourceRef`，或图集坐标越界。图集门禁还会比较源 Asset Manifest 哈希、角色覆盖率、网格尺寸、WebP 文件尺寸和每档 SHA-256，旧图集不能混入新素材版本。来源记录用于检测上游更新、避免重复导入和定位错误；它不是运行时授权检查。

### 4.5 MVP 的选择

MVP 运行时只使用 2D 贴图：`PlaneGeometry + MeshBasicMaterial`。这最适合验证物理、合成和路线差异，也能控制移动端下载体积。3D 模型属于内容生产源和后续表现能力，不是 MVP 依赖。

---

## 5. Schema 设计：让各阶段各用其所需

一个大而全的 `Pal` 接口会把外部数据、策划字段、运行时对象和存档耦合在一起。PalCraft 使用多种 Schema，并通过显式编译/迁移步骤连接它们。

### 5.1 Schema 类型与职责

| Schema | 使用位置 | 特点 |
|---|---|---|
| `SourcePalSchema` | 外部元数据导入 | 容忍缺失字段，保留来源和原始 ID，不进入运行时 |
| `PalAuthoringSchema` | 策划编辑的角色配置 | 可读、允许默认值和标签，便于人工维护 |
| `RouteAuthoringSchema` | 路线模板/生成约束 | 描述目标与限制，不复制角色完整数据 |
| `SceneAuthoringSchema` | 场地和生物群系配置 | 组合视觉、布局、环境机制和可用路线，不写场景专用代码 |
| `RuntimeContentSchema` | 构建生成、游戏加载 | 已规范化、无可选歧义、按 ID 建索引、只读 |
| `AssetManifestSchema` | 资产加载 | URL、尺寸、锚点、哈希和来源引用 |
| `ProfileSaveSchema` | 永久进度 | 金币、解锁、图鉴、设置；带版本并可迁移 |
| `RunSaveSchema` | 断点续玩 | 当前路线、实体、订单、随机数状态 |
| `GameEventSchema` | 调试与分析 | 小型、稳定、无渲染对象或循环引用 |

原则：Zod Schema 是边界处的真相来源；TypeScript 类型用 `z.infer` 生成，避免接口和校验规则漂移。

当前 `SourcePalSchema` 已落地为独立的外部边界：只强制来源、原始 ID 和快照版本，名称、映射 ID、标签与资源 URL允许缺失，并把上游未建模字段保存在 `raw`。`SourcePalSnapshotSchema` 约束同一快照的 Provider 一致且原始 ID 唯一；Wiki 同步脚本在下载和内部 ID 映射前先构造并校验该快照，同时把快照及每个角色的来源元数据交给后续资产导入。这样外部 API 字段变化不会污染 Pal Authoring 或运行时 Schema。

统一导入器检测到 `source-snapshot.json` 时会再次校验 Provider 与 `--source` 一致，并按 Provider/revision 固化到运行素材目录的 `source-snapshots/`；临时下载目录删除后仍可审计和比较上游快照。

### 5.2 策划 Schema

```ts
const PalAuthoringSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  displayNameKey: z.string(),
  tags: z.array(z.string()).default([]),
  source: z.object({
    provider: z.string(),
    sourceId: z.string(),
    snapshotVersion: z.string(),
  }).optional(),
  gameplay: z.object({
    sizeScore: z.number().min(0).max(1),
    massClass: z.enum(["light", "normal", "heavy"]),
    shapeClass: z.enum(["round", "wide", "tall"]),
    rarity: z.number().int().min(1).max(5),
  }),
  assetId: z.string(),
});

const RouteAuthoringSchema = z.object({
  id: z.string(),
  displayNameKey: z.string(),
  sceneTags: z.array(z.string()).min(1),
  tierCount: z.number().int().min(3).max(15).default(11),
  terminalPalId: z.string(),
  mode: z.enum(["fixed", "generated"]),
  fixedPalIds: z.array(z.string()).optional(),
  constraints: z.object({
    requiredTags: z.array(z.string()).default([]),
    excludedPalIds: z.array(z.string()).default([]),
    maxSizeRegression: z.number().min(0).max(1).default(0.1),
    duplicatePolicy: z.enum(["forbid", "allow-variant"]).default("forbid"),
    difficultyBand: z.enum(["easy", "normal", "hard"]),
  }).optional(),
});

const SceneAuthoringSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  displayNameKey: z.string(),
  biomeTags: z.array(z.string()).min(1),
  visualThemeId: z.string(),
  layoutVariantIds: z.array(z.string()).min(1),
  routePolicy: z.object({
    mode: z.enum(["explicit", "tagged"]),
    routeIds: z.array(z.string()).default([]),
    requiredRouteTags: z.array(z.string()).default([]),
    excludedRouteIds: z.array(z.string()).default([]),
  }),
  modifiers: z.array(z.object({
    type: z.enum(["surface-friction", "flow-zone", "impulse-zone", "reward-zone"]),
    zoneId: z.string(),
    strength: z.number(),
    intervalTicks: z.number().int().positive().optional(),
  })).default([]),
  audioThemeId: z.string(),
});
```

`fixed` 用于人工精调路线；`generated` 用于根据约束生成候选路线。两者最终编译成完全相同的运行时结构，因此游戏系统不需要分支判断来源。

### 5.3 运行时 Schema

```ts
const RuntimeTierSchema = z.object({
  tier: z.number().int().positive(),
  palId: z.string(),
  textureId: z.string(),
  renderDiameter: z.number().positive(),
  collisionRadius: z.number().positive(),
  density: z.number().positive(),
  friction: z.number().min(0),
  restitution: z.number().min(0).max(1),
  spawnWeight: z.number().nonnegative(),
});

const RuntimeRouteSchema = z.object({
  id: z.string(),
  contentVersion: z.string(),
  sceneTags: z.array(z.string()),
  tiers: z.array(RuntimeTierSchema),
  rewardMultiplier: z.number().positive(),
  difficultyScore: z.number().min(0),
});

const RuntimeSceneSchema = z.object({
  id: z.string(),
  contentVersion: z.string(),
  visualThemeId: z.string(),
  layoutVariants: z.array(z.object({
    id: z.string(),
    staticBodies: z.array(z.unknown()),
    sensorZones: z.array(z.unknown()),
  })),
  approvedRouteIds: z.array(z.string()).min(1),
  modifiers: z.array(z.unknown()),
  preloadAssetIds: z.array(z.string()),
  difficultyOffset: z.number(),
});
```

构建阶段执行：

```text
Source 数据 + Pal/Route/Scene Authoring 配置 + Asset Manifest
→ 校验和 ID 解析
→ 默认值、平衡公式和路线生成
→ 交叉引用检查
→ 输出 RuntimeContent JSON + 内容哈希 + 校验报告
```

运行时只加载生成文件，不实时抓取 PalDB，不重复执行路线搜索，也不信任未校验的 JSON。

启动器校验 RuntimeContent 的 Schema 与 SHA-256 后，把同一对象直接注入 React App；场地选择、路线池、图鉴和 `GameSession` 都读取这份运行时内容及其 `contentVersion`。Authoring Catalog 只在构建脚本和测试中导入，发布程序不再“校验 JSON 后仍回读源码配置”。

当前 `content:compile` 会将已编译的 6 条路线、8 个场地和 16 个布局输出为 `public/content/runtime-content.json`，使用排序键的 canonical JSON 计算 SHA-256。当前内容版本为 `content-0.6.0`。构建门禁会重新解析 Schema、计算哈希并比较内容版本；Web/Tauri 启动与持久化恢复并行加载该产物，只有 Schema、哈希和 `contentVersion` 均匹配才进入 React 应用，失败时显示可诊断的启动错误。

### 5.4 存档 Schema 和迁移

永久进度与当前局分开存储，避免更新单局结构时破坏用户长期进度：

```ts
const SaveEnvelopeSchema = <T extends z.ZodTypeAny>(payload: T) => z.object({
  schemaVersion: z.number().int().positive(),
  contentVersion: z.string(),
  updatedAt: z.number().int(),
  payload,
});
```

- `ProfileSave`：货币、永久技能、路线完成记录、图鉴和设置。
- `RunSave`：场地 ID、布局变体、路线 ID、环境机制状态、实体的最小物理状态、订单、冷却、分数和 PRNG 状态。
- 不保存 Matter Body、Three Object3D 或 React 状态；加载时由纯数据重建。
- 每次 Schema 升级增加单向迁移函数，例如 `v1 -> v2 -> v3`。
- `contentVersion` 不匹配时，先映射仍存在的 ID；无法恢复的 Run Save 安全放弃，但保留 Profile Save。

当前 `reconcileRunSave` 会在启动选择前解析新 RuntimeContent 中的场地、批准路线、布局和全部已保存 Tier；引用仍有效时更新 `contentVersion`，已移除布局回退到场地默认布局，然后把协调后的 v5 存档交给 `GameSession`。缺失场地/路线、路线不再被场地批准或 Tier 无法解析时才放弃该 Run，Profile 不参与这次清理。

### 5.5 事件 Schema

核心规则通过领域事件与 UI、音效、震动和分析解耦：

```ts
type GameEvent =
  | { type: "pal.spawned"; entityId: string; palId: string; tier: number }
  | { type: "pal.merged"; fromTier: number; toTier: number; combo: number }
  | { type: "order.completed"; orderId: string; reward: number }
  | { type: "run.completed"; routeId: string; elapsedMs: number };
```

事件是已经发生的事实；`throwBall()`、`useSkill()` 等玩家意图使用命令，不混入事件类型。

当前实现使用 `GameCommandSchema` 校验投掷、磁吸、震荡和重抽命令，UI 只负责入队；`GameSession` 在固定 Tick 开头去重并执行。`GameEventSchema` 覆盖开始、投掷、生成、合成、订单、技能、过载和路线完成，有界日志保留最近 64 条供诊断 HUD 与回放排错使用。既有订单的奖励倍率和双倍结果在创建时固化并由 Run Save v6 保存，购买研究升级只影响之后生成的订单。Profile v6 与 Run Save v6 不迁移旧版数据，用于本轮经济重置。

事件还会发布到构造时注入的 `GameEventSink`。React/平台适配层统一把已发生的投掷、生成、合成、订单、技能、过载和完成事件映射为音效与触觉；规则分支只在命令当场失败时使用错误反馈 Port，因此成功反馈、分析或未来回放订阅不会反向影响规则结果。

---

## 6. 可扩展的合成路线方案

### 6.1 目标

路线系统需要同时支持：

- MVP 的一条手工路线。
- 多条策划精调路线。
- 从角色池自动生成候选路线。
- 固定种子复现、难度计算、防重复和内容版本化。
- 将来改变等级数量或终点角色，而不修改合成系统代码。

路线是有序内容数据，不是写在碰撞回调中的 `if/else` 链。

### 6.2 数据模型

运行时把路线编译为两个 O(1) 索引：

```ts
interface CompiledRoute {
  id: string;
  tiers: readonly RuntimeTier[];
  tierByPalId: ReadonlyMap<string, number>;
  nextByTier: ReadonlyMap<number, RuntimeTier>;
}
```

合成系统只查询 `nextByTier.get(currentTier)`。增加新路线或调整角色不会改变系统代码。

当前 `compileRouteIndex` 在创建 `GameSession` 时一次生成 `tierByPalId`、`tierByNumber` 和 `nextByTier` 三个只读查询表。合成、Run Save 恢复、订单恢复和实体恢复均使用 Map 查询，不在物理 Tick 中对 Tier 数组执行线性搜索。

Route 编译器还把难度标签转换为 `difficultyScore + rewardMultiplier` 写入 Runtime Route；正式订单奖励与无渲染模拟都读取同一倍率，避免难度经济只存在于测试脚本或 UI 文案中。

### 6.3 路线生成分两步

不要在玩家开局时从整个角色池临时搜索路线。生成和选择分开：

1. **构建时生成候选**：根据标签、体型趋势、稀有度、轮廓差异和终点约束生成多条候选；运行校验和模拟后，输出已批准路线目录。
2. **运行时选择路线**：只从已批准目录按解锁、历史记录、难度和权重选择一条，速度快且结果可复现。

候选生成可使用带剪枝的搜索：

```text
从 terminalPalId 向前分配 Tier
→ 按 required/excluded 标签过滤候选池
→ 检查体型回退、重复和稀有度区间等硬约束
→ 对主题一致性、轮廓差异和成长曲线打分
→ beam search 每层只保留得分最高的 K 条部分路线
→ 输出前 N 条完整候选供验证与人工批准
```

硬约束用于“必须正确”，评分用于“哪条更好”。评分权重保存在平衡配置中，而不是散落在生成器代码里。

```ts
score =
  sizeProgression * weights.sizeProgression +
  themeCoherence * weights.themeCoherence +
  silhouetteVariety * weights.silhouetteVariety +
  rarityCurve * weights.rarityCurve;
```

当前成长直径、交付价值、生成权重和上述四项评分权重集中在 `BalanceConfigSchema` 校验的配置中；曲线长度必须一致，评分权重之和必须为 1。路线编译器只消费该配置，不再内嵌策划数值。

### 6.4 路线校验

每条编译路线必须通过：

- Tier 从 1 连续递增，数量等于 `tierCount`。
- 最后一级等于 `terminalPalId`。
- 所有 `palId`、`textureId` 和本地化 Key 都存在。
- 角色重复符合策略；普通路线默认不重复。
- 尺寸成长不超过允许的回退量。
- 碰撞半径始终小于渲染半径，且都在棋盘预算内。
- 每一级有生成权重、交付价值和物理参数。
- 路线可以从最低可生成等级通过连续合成到达终点。
- 自动模拟的完成时间、过载率和金币收益落在配置区间内。

构建输出人类可读报告，列出每条路线的成长曲线、难度分、警告和所用素材。

当前 `content:compile` 会同步生成经 `ContentReportSchema` 校验的 `content-report.json`，记录订单、合成、双倍概率、重抽和升级总成本，以及每条路线的 Pal 序列、渲染直径、碰撞半径、生成权重、难度分、素材覆盖和警告，并列出各场地的通关奖励、布局数、Modifier 与批准路线。构建门禁要求报告版本和路线/场地数量与 RuntimeContent 一致，且所有路线素材覆盖完整。

`content:validate` 还会按固定 Seed 对全部 54 个批准场地/布局/路线组合执行 `BalanceConfig.contentGate` 指定数量的无渲染运行，并阻断完成率、平均完成时间、金币、过载率或实体峰值超出配置区间的内容。完整批量报告仍可用 `balance:simulate` 增加 runs 单独生成。

### 6.5 运行时选择与防重复

```ts
effectiveWeight =
  baseWeight *
  unlockFactor *
  difficultyFit *
  recencyPenalty *
  completionBias;
```

- 最近一局使用的路线权重设为 0；候选不足时再放宽。
- 最近多局出现次数越多，`recencyPenalty` 越低。
- 未完成路线可获得小幅 `completionBias`，但不能让随机结果失去变化。
- 选择使用 Run Seed，并把所选路线 ID 与 PRNG 状态写入 Run Save。

当前场地选择会把一个可序列化 Seed 传入路线选择器和 `GameSession`。选择器先排除最近一局路线，再结合近期出现次数、路线是否完成及玩家当前最高 Tier 计算权重；手动路线按钮仍可覆盖推荐结果。开局后最近四条唯一路线写入 Profile v3，Run Save 继续固化最终 `sceneId + layoutVariantId + routeId + rngState`。

### 6.6 内容扩展方式

- 新增角色：添加 Authoring 配置和资产，通过构建校验即可进入候选池。
- 新增路线：添加固定序列或约束模板，生成、模拟并批准，不修改游戏代码。
- 新增场地：添加场景主题、布局和环境机制配置，再关联已批准路线，不修改合成系统。
- 新增规则：给 `RouteAuthoringSchema` 增加带默认值的字段，升级编译器；旧内容仍可解析。
在线内容：完整产品如需远端目录，只下载签名并带版本的 RuntimeContent；核心游戏仍不解析远端 Authoring 配置。

---

## 7. 多场地与生物群系系统

### 7.1 产品模型

PalCraft 不需要复刻《幻兽帕鲁》的开放世界地图。每个场地是一个以草地、海洋、沙漠、雪山、火山、天坠之地、天阳岛或世界树为主题的**有限合成竞技场**。它由四部分组成：

1. 视觉主题：背景、地表、边界装饰、天气、光照、粒子、色彩和音频。
2. 布局变体：可玩区域边界、静态障碍、交付区、危险区和环境作用区。
3. 环境机制：摩擦区、流向力、周期推力或奖励区等经过白名单控制的规则。
4. 路线池：该场地允许抽取的合成路线及其权重。

一局内容选择结果必须完整保存：

```ts
interface RunContentSelection {
  sceneId: string;
  layoutVariantId: string;
  routeId: string;
  seed: string;
}
```

场地、布局与路线使用独立 ID。这样同一条自然系路线可以出现在草地和世界树中，同一火山场地也可以承载多条火系或龙系路线，不需要复制配置。

### 7.2 场景构造

Three.js 场景按固定顺序组装：

```text
Background：天空、远景或全屏渐变
→ Ground：场地底图与可玩区域表面
→ Gameplay Zones：与 Matter Sensor 对齐的可视区域
→ Entities：帕鲁、帕鲁球、任务终端
→ Props：边界外或不影响规则的装饰物
→ Effects：天气、环境粒子、合成和订单特效
→ UI：React HUD，不进入 Three.js Scene
```

当前实现的 `visualLayers` 是数据驱动的装饰层数组，支持 `disc`、`bar` 和 `diamond` 三种低成本图元，以及数量、尺寸、归一化分布区域、调色板角色、透明度和旋转。8 个场地分别用这些通用图元组合出草丛、海浪/气泡、沙丘/热浪、雪花/风纹、火星/岩缝、晶簇、日光/花瓣和树冠/根系。布局使用场地 ID 派生的固定 Seed，因此视觉稳定；新增同类场地只增加 Schema 数据，不修改 `GameSession`。

Matter.js 只构造影响玩法的部分：静态边界、障碍、交付传感器、过载传感器和环境作用区。树木、山脉、海浪等纯背景装饰不创建刚体。需要碰撞的物体必须在 `layoutVariant` 中显式声明，视觉对象通过相同 `zoneId/bodyId` 对齐。

当前实现已为 8 个场地各配置一个开阔布局和一个带场景障碍的布局，共 16 个变体。布局编译时检查发射点、障碍和传感器不越界，并要求恰好一个交付区、危险区和与场景 Modifier 对应的作用区。开始新局时按 Seed 与权重选择布局；Run Save v5 保存 `layoutVariantId`、创建时固化的订单奖励和实体祝福倍率，刷新后使用相同布局、订单价值、环境状态和棋盘状态恢复。交付与过载占用由 Matter Sensor 事件跟踪，不再通过写死坐标轮询。

场地素材建议按包组织：

```text
content-src/scenes/<sceneId>/
├── scene.authoring.json
├── layouts/<layoutVariantId>.json
├── background-source.*
├── ground-source.*
├── props/
├── effects/
├── audio/
└── source.json
```

构建器输出当前平台需要的压缩纹理、音频、布局 JSON 和场景资产清单。场景与角色素材遵循相同的来源、版本、哈希和体积校验规则。

### 7.3 环境机制

环境机制通过通用 `SceneModifierSystem` 执行，不为 `volcano.ts`、`snowMountain.ts` 等场地编写独立规则分支。首批只支持少量可组合 Modifier：

| Modifier | 用途 | 约束 |
|---|---|---|
| `surface-friction` | 冰面、雪地、沙地等局部摩擦变化 | 系数有上下限，不允许产生无法停止的实体 |
| `flow-zone` | 海流、风带等持续方向力 | 只影响区内活动实体，力随质量规范化 |
| `impulse-zone` | 火山喷口、能量脉冲等周期推力 | 有预警、间隔和最大速度限制 |
| `reward-zone` | 世界树祝福、阳光区域等临时奖励 | 只修改奖励或充能，不直接改变合成结果 |

`reward-zone` 当前按实体记录祝福倍率，而不是给整张地图套全局倍率：活动帕鲁进入作用区后获得祝福，合成结果继承两个输入中的较高倍率，交付时在已固化的订单基础奖励之外计算环境加成。该状态进入 Run Save v5，旧存档迁移时默认为 1；因此刷新不会丢失祝福，且祝福不参与碰撞或合成判定。

每个场地最多设置一个主要机制和一个次要机制，避免玩家无法判断碰撞结果。环境机制的更新属于固定物理 Tick，使用同一 Run Seed；视觉效果只表现机制状态，不能成为规则真相来源。

### 7.4 场地与路线的关联

场地不保存完整路线内容，只保存选择规则：

- `explicit`：策划明确列出 `routeIds`，适合剧情、教程和精调关卡。
- `tagged`：从带有指定 `sceneTags` 的已批准路线中选择，适合大量内容扩展。
- 路线仍由第 6 节的构建器生成和校验；场地编译器只建立兼容关系。
- 每个场地必须至少有一条可用路线，并配置一条安全回退路线。
- 同一路线在不同场地中可共享角色序列，但场地难度修正会影响奖励和订单节奏。

默认开局流程是先选场地，再从其批准路线池中选择路线：

```text
玩家选择/系统抽取 sceneId
→ 按 Seed 选择 layoutVariantId
→ 过滤已解锁且兼容的 approvedRouteIds
→ 应用路线防重复和难度权重
→ 固化 RunContentSelection
→ 预加载场地与路线共同需要的资产
```

未来若提供“选择路线”模式，可以反向查询兼容场地；底层数据关系不变。

### 7.5 首批场地设计方向

下表是 PalCraft 的玩法解释，不表示原作地图的官方机制：

| 场地 | 视觉构成 | 主要机制 | 推荐路线标签 |
|---|---|---|---|
| 草地 | 草原、森林边缘、柔和日照 | 标准摩擦，作为基准场地 | `nature`、`starter`、`neutral` |
| 海洋 | 浮岛、浅海、潮汐和浪花 | 有预警的横向海流区 | `water`、`flying` |
| 沙漠 | 沙丘、遗迹、热浪 | 高摩擦沙带或间歇风带 | `ground`、`fire`、`desert` |
| 雪山 | 雪地、冰面、风雪 | 低摩擦冰区与有限雪地阻力 | `ice`、`flying` |
| 火山 | 熔岩远景、黑岩、火星 | 周期喷口推力区 | `fire`、`dragon` |
| 天坠之地 | 晶体、断层、能量风暴 | 有节奏的能量脉冲区 | `dark`、`electric`、`ancient` |
| 天阳岛 | 岛屿、强日照、花木 | 阳光奖励区或技能充能区 | `nature`、`water`、`summer` |
| 世界树 | 巨型树根、云层、发光植被 | 树根障碍与祝福奖励区 | `nature`、`legendary`、`endgame` |

场地差异应首先改变空间决策，不能简单地用全局倍率提高难度。任何新机制必须经过可达性模拟，确保低等级帕鲁不会被永久困住、订单区仍能到达、终点合成仍有合理概率完成。

### 7.6 加载、切换与性能

- 启动一局时只预加载当前场地、路线和公共 UI 资源。
- 场景包按 `sceneId + revision` 缓存；离开场地后释放纹理、材质、几何体和音频引用。
- 重开同一场地可复用不可变视觉资源，但必须重建 Matter World 和机制状态。
- 背景优先使用压缩 2D 层；大量重复草木、岩石和树根使用 InstancedMesh。
- 天气粒子设移动端数量档位；不允许背景效果挤占帕鲁和合成反馈的性能预算。
- 场地切换发生在两局之间，不在单局中途替换 World，避免存档和物理状态复杂化。

当前 `visualLayers` 的每一层只创建一套 Geometry、一个 Material 和一个 `InstancedMesh`，实例矩阵保存各装饰物的位置、旋转和尺寸；所有 8 个场地的 `disc/bar/diamond` 图元都经过结构测试。海洋场地在保留两只动态帕鲁和完整装饰的情况下，浏览器实测 Draw Calls 从约 47 降至 17，减少约 64%。

动态帕鲁使用按 `speciesId` 分组的视觉对象池：同物种 Mesh 共享一套 PlaneGeometry 和 MeshBasicMaterial，实体被合成、交付或回收时只从 Scene 移除并进入池中，后续生成复用同一 Mesh；贴图从生成图切换为单图或纹理图集时只更新共享资源。Session 销毁时每个物种的 Geometry/Material 只释放一次，测试覆盖复用、重复释放保护、贴图更新和最终清理。

### 7.7 MVP 到完整场地集

实现顺序仍从草地基准布局开始验证投掷与合成，再以海洋、雪山验证 `flow-zone` 与 `surface-friction`，最后补齐其余生物群系。当前代码已完成 8 个场地、每场地 2 个布局变体和至少 3 条批准路线；世界树按 `endgame` 标签自动编译全部 6 条路线。每个 Scene Authoring 记录还声明 `minCompletedRoutes + minBestTier` 解锁条件，运行时从 Profile 的唯一完成路线和最高 Tier 派生开放状态，不额外保存容易失真的 `unlockedSceneIds`。新档案从草原开始，逐步开放海洋、沙漠、雪山、火山、天坠之地、天阳岛和世界树；调查图显示未满足条件，完成界面报告本局新开放场地。雷云进化与森潮共生来自候选生成器的固定 Seed 报告，经人工批准后固化为运行路线。后续增加布局或路线只修改 Authoring 数据并经过交叉引用与批量模拟，不能要求修改 `GameSession` 或合成系统。

---

## 8. 实时游戏实现

### 8.1 坐标与棋盘

采用竖屏逻辑坐标，例如 `1080 × 1920`。Matter.js 使用左上原点、Y 向下；Three.js 使用场景中心原点、Y 向上。转换只存在于渲染适配器：

```ts
function physicsToRender(x: number, y: number): THREE.Vector3 {
  return new THREE.Vector3(x - 540, 960 - y, 0);
}
```

业务规则只使用物理坐标，禁止自行做屏幕或 Three 坐标换算。

Pointer 坐标换算已提取为纯函数；它根据画布实际偏移和尺寸映射到逻辑世界，并把捕获后拖出画布的坐标夹紧到 `0..WORLD_WIDTH/HEIGHT`。测试覆盖偏移画布、四角、越界拖拽和布局暂时折叠为零尺寸的有限数值保护。

桌面端把订单、下一只帕鲁和技能控制放在棋盘两侧；窄屏端不简单隐藏这些关键状态，而是在棋盘顶部压缩为双栏任务条，持续显示当前订单进度、奖励和下一只帕鲁的名称/Tier。布局变化只发生在 React/CSS 表现层，不改变逻辑坐标、指针换算或 `GameSession` 状态。

390×844 CSS 视口已经完成浏览器内开局交互和布局测量：`documentElement.clientWidth` 与 `scrollWidth` 均为 390，不产生横向溢出；移动任务条显示为 360×48，桌面任务卡和场地笔记隐藏；顶部栏宽 366，游戏区宽 390；底部技能栏范围为 `y=782..836`，完整落在 844 高的视口内。该结果验证响应式规则和可操作性，不替代第 11.4 节要求的真实移动设备 GPU/FPS 采样。

### 8.2 固定步长和系统顺序

物理使用 60 Hz 固定步长，渲染可变帧率。单 Tick 顺序固定为：

```text
读取已排队命令
→ 应用投掷/技能产生的力
→ Matter.Engine.update
→ 收集碰撞与传感器事件
→ 解析并执行 MergeQueue
→ 解析订单与过载状态
→ 发布领域事件
→ 生成 UI 快照
```

代码中的顺序与上表一致：Pointer/React 回调不直接创建 Matter Body 或修改技能状态，而是提交经过 Schema 校验的命令；同一帧重复技能命令会被去重。规则结果发布为结构化事件，最近事件和数量进入开发 HUD。

每帧最多补算有限 Tick，防止应用从后台恢复后出现“死亡螺旋”。所有随机选择都使用 `GameSession` 持有的可序列化 PRNG，不调用散落的 `Math.random()`。

### 8.3 实体

```ts
interface PalEntity {
  id: string;
  routeId: string;
  palId: string;
  tier: number;
  state: "spawning" | "active" | "merging" | "delivering" | "destroyed";
  body: Matter.Body;
  view: THREE.Object3D;
  mergeLockUntilTick: number;
}
```

MVP 使用圆形碰撞体。渲染尺寸和碰撞尺寸分别配置，避免透明留白影响接触：

```text
collisionRadius ≈ renderDiameter × 0.42–0.47
```

Matter Body 是位置和角度的唯一真相来源；每个渲染帧从 Body 单向同步到 Mesh。

### 8.4 投掷

统一使用 Pointer Events。按下记录起点，拖动显示轨迹，松开生成速度命令：

```ts
const drag = start.clone().sub(current);
const ratio = clamp(drag.length() / maxDragDistance, 0, 1);
const speed = lerp(minThrowSpeed, maxThrowSpeed, ratio);
const velocity = drag.normalize().multiplyScalar(speed);
```

帕鲁球在首次有效碰撞、到达释放线、超时或低速停留后打开。打开操作由状态机保证只执行一次，生成的帕鲁继承部分球速度。

### 8.5 合成

合成条件：同一路线、同 Tier、均为 `active`、未锁定、未在交付状态，并满足相对速度阈值或持续接触时间。

当前碰撞适配器按排序后的实体 ID 维护接触起始 Tick，并为候选记录相对速度和持续时间。`BalanceConfig` 统一配置低速立即合成阈值与高速持续接触 Tick；`collisionEnd` 和实体回收都会清理接触记录，避免旧接触污染重用后的实体。

碰撞回调只记录候选，不直接删除或创建 Matter Body：

```text
collisionStart/Active
→ 规范化实体对 (minId, maxId)
→ 计算接触分和优先级
→ 排序
→ 跳过本 Tick 已使用实体
→ Tick 末执行合成
```

新实体位置取质量加权中心；速度按动量合并后乘衰减系数。合成事件触发动画、音效、震动、连击和订单检查，但这些反馈不能反向决定合成结果。

### 8.6 订单、经济与技能

订单生成器只从当前路线、已可达等级和棋盘/生成池状态中选目标。每个订单在创建时写入奖励，不在完成时使用新公式重算。

```ts
interface Order {
  id: string;
  targetPalId: string;
  targetTier: number;
  reward: number;
  expiresAtTick?: number;
}
```

奖励基于 Tier、路线难度、等待时间和连续完成奖励，并设上下限。经济数值全部来自平衡配置。

当前 `BalanceConfig.economy` 统一定义逐 Tier 订单金币、逐 Tier/连锁合成金币、双倍订单概率、各关首通与重复通关奖励、账簿倍率、重抽费用和六项研究的逐级成本；规则代码不再嵌入这些经济常量。`economy:calculate` 直接读取正式配置，按纯计算方式核对前九关的收入范围和满级预算。

技能以数据描述成本、冷却和等级上限，以代码实现效果。MVP 技能只选择能改变操作的能力，例如轨迹预测、同类磁吸、棋盘震动和下一只重抽。技能通过命令请求执行，由规则层验证金币、冷却和当前阶段。

当前 `SkillDefinitionSchema` 固化磁吸、升空气流和重抽的升级来源、解锁关卡、最大等级与逐级冷却；`progression` 规则函数读取显式效果曲线，`GameSession` 只保留磁吸力、气流力和重抽行为。通关风起之岛后开放升空气流，通关翠竹溪谷后开放同类磁吸，重抽始终开放。

### 8.7 过载

顶部区域使用 Matter Sensor。实体持续进入危险区才累计过载，短暂弹入不处罚。MVP 先提供可恢复流程：

```text
危险区占用超过阈值
→ 暂停投掷
→ 给玩家一次整理/交付机会
→ 恢复或结束本局（由模式规则决定）
```

---

## 9. UI、状态与平台边界

### 9.1 React 与游戏世界

React/Zustand 保存金币、当前订单、下一只、技能冷却、暂停状态和图鉴等低频状态。实体位置、速度、刚体、碰撞和粒子留在 `GameSession`。

UI 只调用命令接口：

```ts
interface GameCommands {
  beginAim(point: Vec2): void;
  updateAim(point: Vec2): void;
  releaseAim(point: Vec2): void;
  useSkill(skillId: string): Result<void, GameRuleError>;
  pause(): void;
}
```

### 9.2 平台能力

只在确有差异的设备能力上使用小接口：

```ts
interface PlatformPort {
  load(key: string): Promise<unknown>;
  save(key: string, value: unknown): Promise<void>;
  vibrate(pattern: "light" | "medium" | "heavy"): Promise<void>;
}
```

Web 和 Tauri 各提供实现。游戏核心依赖接口，不检测 `window.__TAURI__`。MVP 可以先用浏览器存储实现；当 Tauri 目标需要更可靠持久化时替换 Repository，不修改存档 Schema。

当前 Repository 在 Web 中使用带临时键的原子本地缓存；Tauri 在此基础上把同一份已校验 JSON 镜像到应用数据目录。平台文件采用“上一版备份 → 临时文件落盘并 `sync` → 替换主文件”，启动时比较缓存与平台副本时间戳，并从通过 Schema 的最新主副本或备份恢复。删除记录写入本地墓碑，避免异步平台删除失败后旧 Run Save 在下次启动时复活。平台判断与命令调用封装在适配器中，Profile、Run Save 和游戏逻辑只依赖 Repository 函数。

冲突选择已抽成纯函数，测试覆盖平台主/备份取新、本地较新回写、时间相同不重复写、无效本地恢复和删除墓碑阻止旧 Run 复活。Rust 测试使用临时目录实际写入两版记录，验证第二次保存将第一版轮换为备份，随后删除会清理主文件、备份和临时文件。

### 9.3 自动保存

保存发生在完成订单、购买永久升级、生成高 Tier、应用进入后台以及定时检查点。写入使用“临时记录 → 校验 → 原子替换”语义。退出事件只能作为额外机会，不能是唯一保存点。

---

## 10. 从 MVP 扩展到完整产品

这里定义能力递增和技术门槛，不定义日期或发行批次。每一步都必须保持可玩的纵向切片。

### 10.1 MVP：证明核心手感

范围：

- 一个草地场地、一个布局、一条固定路线、5–7 个 Tier 和官方资源生成或临时占位的 2D 贴图。
- 拖拽投掷、平面物理、同级合成和可恢复过载。
- 一个订单槽、金币和 2 个能改变操作的技能。
- 固定种子、Profile/Run Save、浏览器运行。
- 开发 HUD 可查看 FPS、实体数、Seed、碰撞和合成队列。

退出条件：连续游玩无重复合成/丢实体；固定 Seed 可复现；10 分钟单局模拟无存档损坏；中端移动设备达到稳定 30 FPS；玩家能理解并完成一次订单和终点合成。

### 10.2 内容化：证明路线可扩展

- 引入 Zod Schema、内容编译器、Asset Manifest 和构建校验。
- 固定路线扩展到完整 Tier 数，并增加至少三条风格不同的批准路线。
- 加入海洋和雪山场地，用通用 Modifier 验证流向力与局部摩擦机制。
- 路线选择、防重复、内容版本和图鉴生效。
- 自动模拟比较各路线完成时间、过载率和收益。

退出条件：新增角色、固定路线或已有机制类型的场地只改内容文件和素材；游戏代码无需修改；错误交叉引用会阻断构建。

### 10.3 产品化：完成成长与反馈

- 多订单、永久升级、更多主动技能、路线完成奖励和教程。
- 完整音效、震动、合成特效、无障碍设置和设备适配。
- Tauri 存储实现、后台恢复、存档迁移和崩溃恢复。
- 资产管线输出纹理图集和多分辨率资源。
- 补齐计划场地；场地选择、解锁、路线池和完成记录进入产品循环。

退出条件：完整主循环有明确短期与长期目标；存档可跨内容版本升级；UI 不依赖逐帧世界状态。

### 10.4 规模化：增加内容而不增加系统耦合

- 约束式路线候选生成、人工批准工具和批量平衡报告。
- 内容包/远端目录（仅在确有运营需求时），带签名、版本和回滚。
- 可选模式规则，如困难过载、每日 Seed 或主题路线。
- 场地布局变体、兼容路线报告和环境机制批量模拟。
- 仅在视觉收益得到验证后，加入局部实时 3D、动画模型或更复杂碰撞体。

退出条件：大量路线仍使用同一运行时结构；旧存档可迁移；内容更新可以回滚；低端设备资源预算不退化。

### 10.5 明确延后

后端账号、多人同步、排行榜、付费、广告、复杂装备、完整剧情和实时 3D 角色不属于核心玩法的前置条件。只有当本地单人循环和内容生产效率得到数据验证后，才为具体产品目标设计这些系统。

---

## 11. 测试与可观测性

### 11.1 纯规则单元测试

- 合成候选排序、去重和单 Tick 单次参与。
- 路线编译、硬约束、评分和防重复选择。
- 场地编译、兼容路线非空、Modifier 参数范围和布局交叉引用。
- 订单可达性与奖励上下限。
- 技能成本、冷却和状态限制。
- Schema 解析、存档迁移和内容版本兼容。
- PRNG 序列与固定 Seed 复现。

### 11.2 无渲染模拟

`GameSession` 应允许关闭 Three.js 和音频，在 Node 测试中以命令脚本驱动 Matter.js。批量运行固定 Seed，记录：

- 到达各 Tier 的时间。
- 订单完成率和刷新原因。
- 过载率、棋盘实体峰值和睡眠比例。
- 路线金币收益和技能影响。
- 各场地中的可达性、环境机制受力、完成率和难度偏移。
- 未处理事件、悬空实体和非有限数值。

当前 `physics:soak` 使用正式布局边界、静态障碍、传感器、圆形帕鲁刚体和四类场地 Modifier 执行 60 Hz 无渲染耐久运行。默认在天坠之地障碍布局运行 10 分钟，以每 5 秒生成一只、最多 20 个动态刚体模拟实际单局密度，并把非有限状态、越界实体或超过负载上限视为失败。耐久测试曾实际发现周期脉冲导致的高速穿墙；正式 `GameSession` 与测试运行器现共用 `stabilizeDynamicBody`，在每个物理 Tick 后限制极端速度，并把隧穿实体回收到有效边界内。WebGL Context 丢失时，远征立即暂停并持久化；恢复后只有原本正在运行且期间没有新的暂停操作时才自动继续。

### 11.3 集成测试

- Pointer Events 到投掷命令的坐标转换。
- 暂停、后台、恢复和自动保存。
- 纹理丢失时使用占位图且报告错误。
- WebGL Context 丢失与恢复。
- Web 与 Tauri Repository 对同一 Save Schema 行为一致。
- 场地资产预加载、重开、切换和 Three.js 资源释放。

资源释放由独立工具去重处理共享 Texture，并遍历场景树释放 Geometry/Material；测试会监听 `dispose` 调用，验证 InstancedMesh 的共享资源及图集/单图纹理各释放一次。React 切换 `scene/route/seed` 时卸载旧 `GameSession`，因此使用相同清理路径。

### 11.4 性能预算

初始预算：动态帕鲁不超过 60、总刚体不超过 100、移动端最低 30 FPS、推荐 60 FPS。使用纹理图集、对象池、刚体睡眠、最大速度限制和最大补算 Tick 数。预算应由真实设备采样调整，不作为硬编码玩法上限。

桌面浏览器中的 390×844 CSS 视口已验证无横向溢出且核心操作完整可见；这只能作为响应式布局门禁。移动端最低 30 FPS 的退出条件仍必须在目标中端真机上以正式构建采样，不能用桌面浏览器缩窄窗口的帧率代替。

调试快照至少包含：FPS、Tick 延迟、活动/睡眠刚体数、合成队列长度、Draw Calls、当前 Seed、路线/内容版本、贴图来源和最近领域事件。当前贴图来源会显示为 `atlas:compact`、`atlas:scale-2`、`individual` 或 `generated`，便于真机确认图集与回退路径。

---

## 12. 关键技术决策

1. MVP 以 2D 贴图渲染；官方开放 3D 模型是主要素材来源和可选后续表现，不是运行时前置依赖。
2. 项目已获得官方授权，可使用官方开放模型及 Pal DB/Wiki 开放资源；素材仍保留来源、版本和哈希记录，以支持同步和问题定位。
3. 游戏核心保持 TypeScript 可独立运行；Tauri 不参与逐帧物理。
4. Matter.js 是运动状态真相来源，Three.js 单向读取其结果。
5. React/Zustand 只管理低频 UI 状态。
6. 路线采用“构建时生成/校验，运行时选择/查询”，避免开局搜索和硬编码合成链。
7. Source、Authoring、Runtime、Asset、Save 和 Event 使用不同 Schema，以编译与迁移连接。
8. 场地由视觉主题、布局、通用环境 Modifier 和路线池组合；场景代码不按地图名称分叉。
9. 场地与路线保持多对多关系，通过标签或显式列表在构建时编译为批准组合。
10. 扩展顺序先证明手感，再内容化、产品化和规模化；不提前建设后端或发行系统。

---

## 13. 待产品确认事项

- 一局完成终点合成后立即结束，还是允许继续挑战分数与订单。
- 过载默认是可恢复惩罚，还是核心模式直接失败。
- 完整路线固定 11 Tier，还是允许不同模式配置不同 Tier 数。
- 永久金币与局内金币是否为同一种货币。
- 玩家是主动选择场地，还是由系统按进度与防重复规则抽取场地。
- 场地机制是否只改变物理空间，还是也允许影响订单奖励和技能充能。

这些选择会改变内容 Schema 或平衡参数，但不应改变本文定义的核心系统边界。
