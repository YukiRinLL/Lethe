# LETHE — Livre des Songes · 资源与开源致谢 / Credits

## 原创与用户提供素材
- `assets/bg/`：由用户提供的 17 张蓝调梦境图像（全部用于页面背景与间奏展示）。
- `assets/cutouts/`：由 `tools/build_assets.py` 基于相关图像抠图、统一调色并程序化绘制生成（月亮、星、飞蛾、水母、印记、玫瑰窗等透明 PNG）。
- `source/`：最初的参考素材集。

## 开放授权图片（通过 Openverse 聚合）
- `source/more/`：来自 Openverse（https://openverse.org）搜索下载的 CC 授权图片，逐文件作者、许可与来源见 `source/more/credits.json`。

## 轮廓图标 — game-icons.net（CC BY 3.0）
来源：https://github.com/game-icons/icons （https://game-icons.net）
许可：Creative Commons Attribution 3.0 Unported — https://creativecommons.org/licenses/by/3.0/
已去除黑色底并统一填色为 `#dceaff`。

| 文件 | 作者 | 原始路径 |
| --- | --- | --- |
| raven.svg | Lorc | lorc/raven.svg |
| feline.svg | Delapouite | delapouite/feline.svg |
| butterfly.svg | Lorc | lorc/butterfly.svg |
| rose.svg | Lorc | lorc/rose.svg |
| feather.svg | Lorc | lorc/feather.svg |
| spell-book.svg | Delapouite | delapouite/spell-book.svg |
| wax-seal.svg | Lorc | lorc/wax-seal.svg |
| candle-light.svg | Lorc | lorc/candle-light.svg |
| hourglass.svg | Lorc | lorc/hourglass.svg |
| thorny-vine.svg | Lorc | lorc/thorny-vine.svg |
| jellyfish.svg | Lorc | lorc/jellyfish.svg |
| moon-bats.svg | Delapouite | delapouite/moon-bats.svg |
| mirror.svg | Lorc | lorc/mirror-mirror.svg |
| crystal-ball.svg | Lorc | lorc/crystal-ball.svg |
| poison-bottle.svg | Lorc | lorc/poison-bottle.svg |
| coffin.svg | Lorc | lorc/coffin.svg |
| quill-ink.svg | Lorc | lorc/quill-ink.svg |
| anchor.svg | Lorc | lorc/anchor.svg |
| reaper-scythe.svg | Lorc | lorc/reaper-scythe.svg |
| all-seeing-eye.svg | Delapouite | delapouite/all-seeing-eye.svg |
| boss-key.svg | Delapouite | delapouite/boss-key.svg |
| crypt-entrance.svg | Delapouite | delapouite/crypt-entrance.svg |
| big-wave.svg | Lorc | lorc/big-wave.svg |
| magic-potion.svg | Delapouite | delapouite/magic-potion.svg |
| old-lantern.svg | Delapouite | delapouite/old-lantern.svg |

## 开源字体（SIL Open Font License 1.1，经 Fontsource 分发）
来源：https://fontsource.org

- Cinzel、Cinzel Decorative — Natanael Gama
- Cormorant Garamond — Christian Thalmann
- UnifrakturMaguntia — J. "jamesgk" / Unifraktur 项目
- Pinyon Script — Nicole Fally
- Noto Serif SC — Google / Adobe（思源宋体）

## 背景音乐（CC BY 4.0）
- *Late Nights In Osaka* — YellowTree
  - 来源：https://freesound.org/people/YellowTree/sounds/595751
  - 许可：Creative Commons Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/
  - 文件：`assets/audio/late-nights-in-osaka.mp3`（Freesound HQ 预览音质）

## 交互实现
- 转场、拖拽、卡片、Canvas 粒子拖尾与音效均为原创实现。
- 运行时零第三方依赖：原生 CSS 3D、Pointer Events、Canvas 2D、Web Audio API。
