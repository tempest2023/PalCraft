# PalCraft · 合成空涡龙

一款基于 Tauri 2、React、Three.js 和 Matter.js 的二维物理合成游戏。

## 当前可玩内容

- 草地、海洋、沙漠、雪山、火山、天坠之地、天阳岛和世界树，共 8 个场地、16 个可复现布局变体。
- 数据驱动的场地解锁：按唯一完成路线数和最高 Tier 逐步开放地图，调查图显示条件，通关时提示新场地。
- 龙脉远征、长空巡游、潮汐谱系、遗迹回响、雷云进化和森潮共生，共 6 条七阶路线。
- 海流、局部摩擦、周期脉冲和订单祝福四种数据驱动环境机制；每个场地还有独立的数据驱动视觉图元组合。
- 指针/触控瞄准投掷、帕鲁球释放、二维物理碰撞和确定性合成队列。
- Zod 校验的投掷/技能命令队列与 64 条有界领域事件日志，所有命令在固定物理 Tick 开头执行。
- 单订单起步，并可通过永久研究升级为双订单；订单收益和路线首通奖励进入长期经济循环。
- 四项永久升级：双轨档案台、场域电容、协会账簿和讯号棱镜。
- 同类磁吸、场地震荡和付费重抽，冷却或费用会受到研究等级影响。
- 事件驱动的新手调查指南，覆盖投掷、合成、订单交付和技能使用。
- 合成音效、触觉反馈、减少动态和高对比设置。
- 本地图鉴、最近路线防重复选择、路线完成记录、Profile v1→v2→v3 与 Run Save v1→v2→v3→v4 迁移、布局、固化订单奖励和断点棋盘恢复。
- Web 原子缓存与 Tauri 应用数据目录双层持久化，带时间戳冲突选择、上一版备份和删除墓碑。
- 终端过载回收、桌面/移动响应式 HUD；窄屏任务条仍保留订单进度、奖励和下一只帕鲁。
- 可开关的开发诊断 HUD，显示 FPS、Tick、物理耗时、刚体、Draw Calls、RNG、贴图来源和最近领域事件。
- 固定 Seed 无渲染平衡模拟，批量比较全部 54 个批准场地/布局/路线组合的完成时间、收益和过载率。
- 真实 Matter.js 30 分钟耐久模拟，覆盖障碍、传感器、场地脉冲、速度门限和越界回收。
- Pal Authoring 目录、固定路线编译器和带剪枝评分的候选路线生成器；候选不会在玩家开局时临时搜索。
- 构建阶段生成带 SHA-256 的 RuntimeContent；Web/Tauri 启动时校验 Schema、版本和内容完整性。
- 24 个来自 Palworld Wiki 的 512×512 透明游戏图标，Asset Manifest 记录来源页、上游版本、本地哈希和尺寸。
- 128/256 两档 WebP 运行时纹理图集，按设备像素比选择；源哈希、UV、尺寸和文件哈希进入构建门禁。

运行时优先加载 Asset Manifest 中的正式图标；素材缺失或加载失败时自动使用程序生成的占位贴图，不影响游戏规则。

## 运行

```bash
bun install
bun run dev
```

浏览器地址：`http://127.0.0.1:1420/`

Tauri 桌面版：

```bash
bun run tauri dev
```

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
