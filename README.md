# PalCraft · 合成空涡龙

一款基于 Tauri 2、React、Three.js 和 Matter.js 的二维物理合成游戏。

## 当前可玩内容

- 草地、海洋、沙漠、雪山、火山、天坠之地、天阳岛和世界树，共 8 个场地、16 个可复现布局变体。
- 数据驱动的场地解锁：按唯一完成路线数和最高 Tier 逐步开放地图，调查图显示条件，通关时提示新场地。
- 龙脉远征、长空巡游、潮汐谱系、遗迹回响、雷云进化和森潮共生，共 6 条七阶路线。
- 海流、局部摩擦、周期脉冲和订单祝福四种数据驱动环境机制；每个场地还有独立的数据驱动视觉图元组合。
- 场景重复装饰按视觉层使用 InstancedMesh 合批，海洋场地实测 Draw Calls 从约 47 降至 17。
- 帕鲁视觉对象按物种共享 Geometry/Material 并回收到 Mesh 池，合成、交付和重开不再反复分配 GPU 资源。
- 指针/触控瞄准投掷、帕鲁球释放、二维物理碰撞和确定性合成队列。
- Pointer 坐标按实际画布映射并夹紧越界拖拽；场景切换会去重释放共享 Texture、Geometry 和 Material。
- 合成接触对按规范化实体 ID 跟踪；低相对速度可立即合成，高速接触需持续达到配置 Tick，分离或实体回收会清理状态。
- Zod 校验的投掷/技能命令队列与 64 条有界领域事件日志，所有命令在固定物理 Tick 开头执行。
- 成功音效与触觉由注入的 Event Sink 根据领域事件统一映射；规则分支不直接调用平台反馈。
- 单一 `RunPhase` 状态机约束 loading/ready/aiming/resolving/paused/overload/completed，避免多个布尔状态产生非法组合。
- 单订单起步，并可通过永久研究升级为双订单；订单收益和路线首通奖励进入长期经济循环。
- 四项永久升级：双轨档案台、场域电容、协会账簿和讯号棱镜。
- 同类磁吸、场地震荡和付费重抽，冷却或费用会受到研究等级影响。
- 主动技能的费用、冷却、最低值、每级缩减和等级上限由 Skill Definition Schema 描述，效果逻辑只实现行为。
- 事件驱动的新手调查指南，覆盖投掷、合成、订单交付和技能使用。
- 合成音效、触觉反馈、减少动态和高对比设置。
- 本地图鉴、最近路线防重复选择、路线完成记录、Profile v1→v2→v3 与 Run Save v1→v2→v3→v4→v5 迁移、布局、固化订单奖励、实体祝福状态和断点棋盘恢复。
- 内容版本变化时先协调仍存在的场地/路线/Tier；移除的布局回退到场地默认布局，只有无法解析引用的单局才安全放弃。
- Web 原子缓存与 Tauri 应用数据目录双层持久化，带时间戳冲突选择、上一版备份和删除墓碑。
- `GameSession` 只依赖注入的 RunRepository 与 FeedbackPort；React 组合具体 Web/Tauri 存储及音效/触觉适配器。
- 手机竖屏优先的信息架构：主界面分别进入地图选择、功能台、帕鲁图鉴、玩法说明和设置，不再把局外系统堆叠在游戏界面。
- 沉浸式全屏合成场仅保留金币、订单、下一只、负载和暂停 HUD；合成路径按需展开，磁吸与震荡位于发射台两侧，冷却通过阴影恢复进度展示。
- 390×844 与 320×568 移动视口已完成页面流、开局交互和布局验收：无横向溢出，核心触控目标不小于 44×44px。
- 可开关的开发诊断 HUD，显示 FPS、Tick、物理耗时、刚体、Draw Calls、RNG、贴图来源和最近领域事件。
- 固定 Seed 无渲染平衡模拟，批量比较全部 54 个批准场地/布局/路线组合的完成时间、收益和过载率。
- 内容校验自动对 54 个组合执行配置化的小样本确定性门禁，限制完成率、平均时长、收益、过载率和实体峰值。
- 真实 Matter.js 30 分钟耐久模拟，覆盖障碍、传感器、场地脉冲、速度门限和越界回收。
- Pal Authoring 目录、固定路线编译器和带剪枝评分的候选路线生成器；候选不会在玩家开局时临时搜索。
- 路线成长曲线与候选评分权重集中在经 Schema 校验的平衡配置；运行时为 Pal/Tier/下一 Tier 建立 O(1) 只读索引。
- 合成、首通/重复通关、订单成长和研究成本曲线等经济参数统一由 BalanceConfig 提供。
- 每条运行路线携带编译后的难度分与奖励倍率，正式订单和无渲染模拟消费同一数值。
- 构建阶段生成带 SHA-256 的 RuntimeContent；Web/Tauri 启动时校验 Schema、版本和内容完整性。
- 发布运行时把已验签 RuntimeContent 直接注入 App/GameSession，图鉴也从运行路线派生，不再回读 Authoring 源模块。
- 构建同步生成 `content-report.json`，固化每条路线的成长曲线、难度、素材覆盖、警告及场地兼容关系。
- 外部 Pal DB/Wiki/官方元数据先进入容错的 SourcePal 快照 Schema，保留原始 ID、来源版本和原始字段，再映射到内部 `speciesId`。
- 24 个来自 Palworld Wiki 的 512×512 透明游戏图标，Asset Manifest 记录来源页、上游版本、本地哈希和尺寸。
- 128/256 两档 WebP 运行时纹理图集，按设备像素比选择；源哈希、UV、尺寸和文件哈希进入构建门禁。

运行时优先加载 Asset Manifest 中的正式图标；素材缺失或加载失败时自动使用程序生成的占位贴图，不影响游戏规则。

## 开发、构建与发布

### 开发环境要求

- Bun 1.3.9
- Node.js `^20.19.0`、`^22.12.0` 或 `>=24.0.0`（推荐 Node.js 22 LTS；Node.js 21/23 不受当前 Vite/Vitest 支持）
- Rust stable（仅 Tauri 桌面端和移动端开发需要）

安装项目依赖：

```bash
bun install
```

### Web

```bash
bun run dev
```

浏览器地址：`http://127.0.0.1:3003/`

Web 生产构建与本地预览：

```bash
bun run build
bun run preview
```

部署 Web 正式站点时建议设置规范域名，构建会据此生成 canonical、Open Graph URL、游戏结构化数据、`robots.txt` 与 `sitemap.xml`：

```bash
SITE_URL=https://your-domain.example bun run build
```

Vercel 会自动回退到 `VERCEL_PROJECT_PRODUCTION_URL`。绑定自定义域名后，请在 Vercel 的 Production 环境变量中设置 `SITE_URL=https://你的正式域名`，避免把 `*.vercel.app` 地址声明为规范网址。

构建会同时生成中文 `/`、日文 `/ja/` 和英文 `/en/` 三个可索引入口；每个入口使用对应 i18n SEO 文案，并通过 canonical、`hreflang` 和 sitemap 互相关联。

### Tauri 桌面端

```bash
# 开发模式（热更新）
bun run tauri dev

# 从品牌图生成带透明圆角的 macOS 图标与 icon.icns
bun run assets:build-macos-icon

# 调试构建
bun run tauri build --debug

# Release 构建，并生成当前平台的安装包/应用包
bun run tauri build
```

`tauri build` 默认就是 release 模式，没有单独的 `tauri release` 命令。如果需要把编译与打包拆开：

```bash
bun run tauri build --no-bundle
bun run tauri bundle
```

默认产物位于 `src-tauri/target/release/bundle/`。Release 安装包是否签名和公证，取决于 macOS、Windows 或 Linux 的平台签名配置。

#### Windows / Linux 正式发行包

正式桌面发行固定为 x64 架构，并使用平台专用配置：

```bash
# 在 Windows x64 上生成 NSIS .exe 与 MSI .msi
bun run release:windows

# 在 Linux x64 上生成 AppImage、Deb 与 RPM
bun run release:linux
```

Windows 产物位于 `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/`；Linux 产物位于 `src-tauri/target/x86_64-unknown-linux-gnu/release/bundle/`。Windows 的 NSIS 安装器支持简体中文/英文并按当前用户安装；MSI 的 Upgrade Code 已固定，后续版本不得更换。Linux AppImage 会携带媒体框架，以保证游戏音频在更多发行版上可用。

仓库的 `Desktop Release` GitHub Actions 工作流会在两类场景运行：

- 手动触发：只生成 Actions 构建产物，适合发行前测试。
- 推送与应用版本一致的 `vX.Y.Z` 标签：构建安装包并创建 GitHub 草稿 Release，真机验收后再手动公开。

三个版本号必须始终一致，可在打标签前执行检查：

```bash
bun run release:check
```

Windows 公开发行使用 Authenticode 代码签名证书。将 PFX 文件做 Base64 编码后保存为仓库 Secret `WINDOWS_CERTIFICATE`，密码保存为 `WINDOWS_CERTIFICATE_PASSWORD`；工作流会自动导入、签名并验证 `.exe/.msi`。手动触发时未配置证书仍可生成未签名测试包；版本标签触发的正式 Release 会在缺少证书时停止，避免误发未签名安装器。

建议的正式发布顺序：

```bash
# 1. 同步 package.json、src-tauri/tauri.conf.json、src-tauri/Cargo.toml 中的版本
bun run release:check
bun run verify

# 2. 提交后创建同版本标签并推送，例如 0.1.0
git tag v0.1.0
git push origin v0.1.0
```

草稿 Release 生成后，应分别在干净的 Windows 10/11 与主流 Linux 发行版上检查安装/卸载、首次启动、音频、存档恢复和中文显示，再公开发布。

### Tauri 移动端

第一次为项目生成原生工程时执行：

```bash
bun run tauri android init
bun run tauri ios init
```

iOS 命令只能在已安装 Xcode 的 macOS 上运行；Android 命令需要 Android Studio、Android SDK 和 JDK。

#### PC、iOS、Android 并行开发

三个 Tauri 开发目标使用互不冲突的 Vite HTTP 与 HMR 端口：

| 目标 | HTTP | HMR |
| --- | ---: | ---: |
| PC | `3003` | `3004` |
| iOS | `3005` | `3006` |
| Android | `3007` | `3008` |

可以在三个终端中同时启动：

```bash
bun run tauri dev
bun run tauri ios dev
bun run tauri android dev
```

Tauri 会自动合并 `tauri.conf.json`、`tauri.ios.conf.json` 或 `tauri.android.conf.json`，并调用对应的 `dev:pc`、`dev:ios` 或 `dev:android` 前端脚本。所有端口都启用了严格占用检查；如果启动失败，可用 `lsof -nP -iTCP:<端口> -sTCP:LISTEN` 查找占用进程。

在 iOS 或 Android 真机上开发时，可给对应命令增加 `--host`，让 Tauri 选择局域网地址并通过 `TAURI_DEV_HOST` 暴露 Vite 服务；主机防火墙需要允许该平台对应的 HTTP 与 HMR 端口。

#### Android

```bash
# 在已连接设备或模拟器上开发（热更新）
bun run tauri android dev

# 打开 Android Studio 进行开发
bun run tauri android dev --open

# 在设备上运行生产模式应用
bun run tauri android run --release

# 生成调试 APK
bun run tauri android build --debug --apk

# 生成 Release APK，用于本地安装或店外分发
bun run tauri android build --apk

# 生成 Release AAB，用于 Google Play
bun run tauri android build --aab
```

Android 产物位于 `src-tauri/gen/android/app/build/outputs/`。上传 Google Play 前必须配置 release 签名；首次发布需在 Google Play Console 中手动创建 release 并上传 AAB。

#### iOS

```bash
# 在已连接设备或模拟器上开发（热更新）
bun run tauri ios dev

# 打开 Xcode 进行开发
bun run tauri ios dev --open

# 在设备上运行生产模式应用
bun run tauri ios run --release

# 生成调试构建
bun run tauri ios build --debug

# 生成 TestFlight 测试包
bun run tauri ios build --export-method release-testing

# 生成可上传 App Store Connect 的 Release IPA
bun run tauri ios build --export-method app-store-connect
```

iOS 产物位于 `src-tauri/gen/apple/build/`。TestFlight 和 App Store 发布前需在 Xcode/Apple Developer 中配置开发团队、证书与 Provisioning Profile。

更新游戏图片、帕鲁立绘或原生 App 图标时，请参考 [iOS 素材同步指南](docs/ios-assets-sync.md)。

详细的环境准备、签名和商店上传流程见 [Tauri v2 CLI](https://v2.tauri.app/reference/cli/)、[Distribute](https://v2.tauri.app/distribute/)、[Google Play](https://v2.tauri.app/distribute/google-play/) 和 [App Store](https://v2.tauri.app/distribute/app-store/)。

## 验证

```bash
bun run test
bun run test:rust
bun run content:compile
bun run content:validate
bun run routes:generate -- --count 5
bun run balance:simulate -- --runs 500
bun run physics:soak -- --minutes 30
bun run build
```

完整交付门禁可一次运行：

```bash
bun run verify
```

## 导入官方和社区开放素材

刷新当前 Wiki 透明图标：

```bash
bun run assets:fetch-wiki
```

同步脚本优先使用 `<Pal name> icon.png`，主图仅作为缺失回退；下载在构建阶段完成，游戏运行时不热链第三方站点。

社区同步会先生成经 `SourcePalSnapshotSchema` 校验的快照；统一导入器把它保存在 `public/assets/pals/source-snapshots/`，以 Provider 与 revision 命名，后续可比较上游变更而不依赖在线 API。

官方游戏资源通过 FModel 导出时，在 Package Search 中搜索 `SK_<Pal 内部代号>`，分别保存该角色文件夹的 Models（PSK/PSKX）与 Textures（PNG）。把完整 `Output/Exports` 交给分拣命令：

```bash
bun run models:stage-fmodel -- \
  --input "/path/to/FModel/Output/Exports" \
  --output ./official-model-source \
  --revision palworld-current
```

脚本内置当前 24 个角色的 `speciesId ↔ SK_<内部代号>` 映射，缺少任意预期模型时失败；试做少量角色可添加 `--allow-partial`。它会保留 PSK、同目录贴图与来源元数据，并整理为“每个帕鲁一个文件夹”：

```text
asset-source/
├── lamball/
│   ├── model.psk
│   ├── textures/
│   └── source.json
└── cattiva/
    ├── model.psk
    ├── textures/
    └── source.json
```

安装 Blender 4.x 与 `io_scene_psk_psa` 插件后，统一转换为规范化 GLB 并生成 512×512 透明肖像：

```bash
bun run models:render -- \
  --input ./official-model-source \
  --output ./derived-pal-assets \
  --blender /Applications/Blender.app/Contents/MacOS/Blender \
  --psk-addon /path/to/io_scene_psk_psa.zip
```

`models:render` 同时支持已经取得的 GLB、glTF 和 FBX。所有来源都会统一脚底原点、角色高度、朝向和材质贴图，并输出 `model.glb` 与 `portrait.png`。然后执行正式导入：

```bash
bun run assets:import -- \
  --input ./derived-pal-assets \
  --source official-game-open \
  --revision palworld-current
```

`--source` 也支持 `pal-db` 和 `pal-wiki`。导入器会复制运行素材、读取贴图尺寸、计算 SHA-256，输出 `public/assets/pals/asset-manifest.json`，并自动生成两档 WebP 图集。只需重新生成图集时运行：

```bash
bun run assets:build-runtime
```

官方 GLB/GLTF 模型进入运行目录前先执行预算检查：

```bash
bun run models:inspect -- --input ./derived-pal-assets --output ./model-report.json
```

检查项包括 GLB 2.0 结构、文件体积、三角面、节点、材质、纹理、骨骼和动画数量。导入器会再次执行相同门禁，并把指标写入 Asset Manifest。

若源文件本身已经是 GLB/glTF/FBX，也可直接批量生成统一的 512×512 透明 RGBA 立绘：

```bash
bun run models:render -- \
  --input ./official-model-source \
  --output ./derived-pal-assets \
  --blender /Applications/Blender.app/Contents/MacOS/Blender

bun run assets:import -- \
  --input ./derived-pal-assets \
  --source official-game-open \
  --revision palworld-current
```

渲染目录会同时保留规范化模型、原始模型副本和 `source.json`，因此生成图与官方源版本可以追溯。当前仓库尚未包含官方 PSK/FBX/glTF 源模型，未安装 Blender 时游戏继续使用已经导入的透明 Wiki 图标。

## 核心目录

```text
src/content/       Zod Schema、Pal 目录、路线编译/生成、场地和永久成长
src/game/          固定步长、Matter.js、Three.js、布局传感器和规则
src/persistence/   Profile/Run Save、迁移与校验
src/platform/      音效、设备触觉反馈和跨平台持久化适配
src/simulation/    固定 Seed 无渲染平衡模拟
src/state/         Zustand HUD 状态
scripts/           素材导入、内容校验和平衡报告
```
