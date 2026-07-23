# iOS 素材同步指南

本文档说明如何将 PalCraft 的图片素材同步到 Tauri v2 iOS App。项目中有三类素材，各自的处理流程不同：

| 素材类型 | 主要位置 | 同步方式 |
| --- | --- | --- |
| UI、背景、帕鲁球等运行时图片 | `public/assets/` | 重新运行 iOS dev 或 build |
| 帕鲁立绘与运行时纹理图集 | `public/assets/pals/` | 通过素材导入流程重建 manifest 和图集 |
| iOS 主屏幕上的原生 App 图标 | `public/assets/branding/game-icon.png` | 运行 `tauri icon` 后重新构建 |

## 一、同步普通运行时图片

普通游戏图片放在 `public/assets/` 下，例如：

```text
public/assets/
├── branding/
├── spheres/
└── ui/
```

替换或新增文件后，代码中使用从 `/assets/` 开始的 URL，例如：

```tsx
<img src="/assets/ui/generated/coin.png" alt="金币" />
```

开发时重新启动 iOS dev：

```bash
bun run tauri ios dev
```

Vite 会从 `public/` 直接提供最新图片。如果替换了同名文件，建议停止正在运行的 dev 进程后重新启动，避免 WKWebView 继续使用缓存。

生成可独立运行的模拟器 App：

```bash
bun run tauri ios build --debug --target aarch64-sim --no-sign
```

生成需要签名的设备或发布构建：

```bash
bun run tauri ios build
```

`ios build` 会自动执行项目的 `beforeBuildCommand`，即 `bun run build`，所以不需要手动把 `public/assets` 复制到 `src-tauri/gen/apple` 中。

## 二、同步帕鲁立绘

帕鲁立绘参与 Asset Manifest、内容哈希和 WebP 纹理图集生成，不应只替换 `public/assets/pals/*/portrait.png` 就直接构建。否则 `content:validate` 会报素材哈希不匹配，或纹理图集继续包含旧图。

### 刷新 Wiki 素材

```bash
bun run assets:fetch-wiki
bun run content:validate
bun run tauri ios dev
```

`assets:fetch-wiki` 会自动：

1. 下载当前 Wiki 素材。
2. 通过 `scripts/sanitize-png-alpha.py` 清理完全透明像素里的彩色 RGB 数据。
3. 更新 `public/assets/pals/asset-manifest.json`。
4. 重新计算 SHA-256 内容哈希。
5. 重建 128/256 两档 WebP 运行时纹理图集。

透明像素清理对 iOS 很重要。某些上游 PNG 会在 alpha 为 0 的像素中保留彩色数据；iOS WKWebView 在 `drop-shadow` 和 GPU 合成路径下可能将这些颜色显示为横向拖影。项目的导入器会自动消除这种不兼容数据。

### 导入自定义帕鲁素材

准备完整的素材目录，每个帕鲁使用内部 `speciesId` 作为目录名：

```text
my-pal-assets/
├── cattiva/
│   ├── portrait.png
│   └── source.json       # 可选
├── lamball/
│   └── portrait.png
└── ...
```

执行导入：

```bash
bun run assets:import -- \
  --input /absolute/path/to/my-pal-assets \
  --output public/assets/pals \
  --source official-game-open \
  --revision custom-2026-07
```

`--source` 也可使用 `pal-db` 或 `pal-wiki`。导入目录需要包含当前版本的完整帕鲁集合，因为命令会根据输入目录重新生成整个 Asset Manifest。

导入完成后验证：

```bash
bun run content:validate
```

如果只需要根据当前 manifest 重建纹理图集：

```bash
bun run assets:build-runtime
```

## 三、同步 iOS App 图标

项目的原生图标源文件是：

```text
public/assets/branding/game-icon.png
```

替换它之后运行：

```bash
bun run tauri icon public/assets/branding/game-icon.png
```

该命令会生成桌面端、Android 和 iOS 需要的各种图标尺寸，并更新当前已生成的 Apple `AppIcon.appiconset`。

清理 Xcode 构建缓存：

```bash
cd src-tauri/gen/apple

xcodebuild \
  -project palcraft.xcodeproj \
  -scheme palcraft_iOS \
  clean

cd ../../..
```

然后重新构建或启动：

```bash
bun run tauri ios dev
```

iOS 主屏幕可能继续显示旧图标。这是 SpringBoard 图标缓存，不代表新图标没有打包。如果清理和重新构建后仍未刷新，可以删除模拟器或设备上的旧 App 后重新安装。注意：删除 App 会同时删除该 App 的本地存档。

## 四、推荐的完整同步检查

更新素材后，推荐按以下顺序执行：

```bash
# 1. 如果更改了帕鲁立绘，先运行 fetch 或 import
bun run assets:fetch-wiki

# 2. 验证 manifest、哈希、图集和内容
bun run content:validate

# 3. 验证前端生产构建
bun run build

# 4. 构建 ARM64 iOS 模拟器 App
bun run tauri ios build --debug --target aarch64-sim --no-sign
```

开发期间只更改 UI 图片时，通常只需要：

```bash
bun run tauri ios dev
```

## 五、常见问题

### 修改图片后 iOS 仍显示旧图

1. 停止当前 `ios dev` 进程。
2. 重新启动 `bun run tauri ios dev`。
3. 如果仍无变化，执行上面的 `xcodebuild ... clean`。
4. 原生 App 图标仍未刷新时，删除已安装 App 后重装。

### 帕鲁立绘在 iOS 出现横向拖影

不要直接复制上游 PNG 到运行目录。使用 `assets:fetch-wiki` 或 `assets:import`，确保图片经过 `sanitize-png-alpha.py` 处理。

### 构建报 `Directory not empty`

Tauri 可能在移动新 App 产物时遇到上一次的模拟器输出。先备份或移除：

```text
src-tauri/gen/apple/build/arm64-sim/palcraft.app
```

然后重新构建。

### App 启动后立即出现 `EXC_BREAKPOINT (SIGTRAP)`

iOS 的内部产品名和可执行文件名必须保持为 ASCII `palcraft`。当前项目通过
`src-tauri/tauri.ios.conf.json` 和 Apple 工程中的 `PRODUCT_NAME` 固定该名称，
同时使用 `CFBundleDisplayName` 让主屏幕名称继续显示为“合成空涡龙”。

不要把 Apple 工程的 `PRODUCT_NAME` 改成纯中文。纯中文可执行文件名会让 Wry
在查询 `com.apple.WebKit` Bundle 版本时触发 CoreFoundation/NSBundle 的
`SIGTRAP` 启动崩溃。

### 构建报 `Multiple commands produce ... libapp.a`

检查 `src-tauri/gen/apple/project.yml` 中的 `Externals` 是否保持：

```yaml
- path: Externals
  buildPhase: none
```

然后重新生成 Xcode 工程：

```bash
cd src-tauri/gen/apple
xcodegen --spec project.yml
cd ../../..
```

## 六、不要重新执行 iOS init

素材同步不需要执行：

```bash
bun run tauri ios init
```

`ios init` 用于首次生成 Apple 工程，不是素材同步命令。重新执行可能覆盖当前 `project.yml` 中针对 `libapp.a` 和 ARM64 Bun 的修复。
