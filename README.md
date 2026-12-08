# 铲研所 · JCC Lab

面向 **金铲铲之战 / 云顶之弈** 玩家的长期维护型跨平台全离线工具箱（支持 **Web PWA 在线直开**、**Windows 桌面悬浮窗**、**iOS 无签 IPA**），当前完整适配 **S19 强音对决** 赛季。支持浅白 / 深黑双主题，核心资料与图标全部本地打包，热门强度榜单支持双端免重装热更新。

- **在线网页版（PWA 全离线）**：**https://jcc.74759809.xyz**（已托管于 Cloudflare Pages，iPhone Safari 打开「分享 → 添加到主屏幕」即可免签永不掉签使用）

---

## 核心功能

1. **热门上分阵容（支持热更新）**
   - 实时同步梯度排行、均名、前四率、登顶率与主 C / 主坦推荐三件套，内置阵容内解锁卡提示与「我的收藏」。
   - 内置双源热更新（GitHub Raw 优先 + jsDelivr CDN 容灾），点击顶部「同步阵容」即可在不重新安装包的前提下获取当日最新榜单。
2. **史密奇 9 羁绊求解器**
   - 支持 **强度优先**（联动实时大数据权重）与 **好凑优先** 双策略，以及 **补牌模式** / **改阵模式**。
   - 完整覆盖 S19 全部特殊机制：40 组「合奏」、K/DA 按星级计数、纳什男爵占 2 格、纹章分配与金铲铲 / 金锅锅自动补缺。
   - 支持一键复制 / 解析官方 `TFTSet19` 阵容码。
3. **S19 全量资料库与 21 张层数奖励表**
   - 内置 **94 张单卡**、**48 个羁绊**、**156 件装备（含合成公式与推荐佩戴）**、**357 个符文** 以及 **320 张离线图标**。
   - 完整收录高能流行热力值、真实伤害珠光贵气、萨勒芬妮、8 比特音乐、探戈彩蛋、节拍降临及 15 个随机奖励符文共 **21 张官方层数奖励表**，精确标注每档奖励的**星级、张数、道具数量与骰子点数**。
4. **全 32 张解锁卡速查 & 自由羁绊试算器**
   - 按条件分类速查全部 32 位需解锁英雄，勾选「本局已解锁」可实时联动求解器。
   - 自由排布阵容并实时预览非独占 / 独占羁绊与部分解锁卡的达标进度。
5. **Windows 桌面端 & 游戏内悬浮置顶窗**
   - 主界面采用清晰双栏布局（左列表 + 右详情），支持 `Alt + Q` 全局快捷键快速显隐。
   - 一键切换为**可调大小、字号与透明度的悬浮置顶卡片**，覆盖在游戏窗口上方随时查阵、查层数表与抄阵容码。

---

## 下载与安装

前往项目的 **[GitHub Releases 最新版本页面](https://github.com/sereinibex/jcc-lab/releases/latest)** 下载对应平台安装包：

### Windows 桌面端（64 位）
- **解压即用版**：下载 `JccLab-Win64.zip`，解压后直接运行 `JccLab.exe`（支持单实例互斥与悬浮置顶）。
- **安装版**：下载 `JccLab-Setup-<version>.exe`，按中文安装向导一步步安装并自动创建桌面快捷方式。

### iOS 端（无签 IPA / Web PWA）
- **在线免安装 / Safari 添加到主屏幕（推荐，永不掉签）**：直接用 iPhone Safari 打开 **[https://jcc.74759809.xyz](https://jcc.74759809.xyz)**，点击底部「分享 → 添加到主屏幕」，即可作为全屏离线原生应用使用（每次推送 `main` 分支后由 Cloudflare Pages 自动更新）。
- **无签 `.ipa` 安装**：下载 `JccLab-unsigned.ipa`，通过 **巨魔商店（TrollStore）** 永久免签安装，或使用 **AltStore / Sideloadly / 爱思助手** 自签安装到 iPhone。

---

## 长期维护与自动化机制

本仓库面向多赛季长期演进设计，数据同步与多端发版均由 GitHub Actions 自动驱动：

- **每日自动同步榜单**：[`.github/workflows/sync-jcc-meta.yml`](.github/workflows/sync-jcc-meta.yml) 每日北京时间 `06:00` 与 `18:00` 自动运行 `scripts/sync-jcc-meta.mjs`，抓取最新阵容梯度与出装写入 `public/data/s19-meta.json` 与 `src/data/s19-meta.json`。
- **静态赛季全量同步**：赛季更新或数值调整时，运行 `npm run sync-data`（`scripts/fetch-s19-data.mjs`）一键重建英雄、羁绊、装备、符文、21 张奖励表与离线图标资产。
- **双端自动构建**：
  - Windows 端（`.zip` + `.exe`）：[`.github/workflows/build-windows-exe.yml`](.github/workflows/build-windows-exe.yml)
  - iOS 无签端（`.ipa`）：[`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml)

---

## 本地开发与构建

```bash
# 安装 Web 端依赖
npm install

# 启动本地开发服务器（手机同局域网可加 --host）
npm run dev

# 运行全套单元测试
npm test

# 构建 Web 生产产物（dist/）
npm run build

# 手动同步静态资料 / 实时榜单
npm run sync-data
npm run sync-meta
```

Windows 桌面端本地调试（需先执行 `npm run build`）：

```bash
cd desktop
npm install
npm start
```

---

## 致谢与数据来源

- 特别感谢 **[金铲铲大数据（jcc.datatft.com）](https://jcc.datatft.com/)** 提供权威、及时且结构完整的金铲铲 S19 单卡属性、羁绊详情、装备配方、强化符文、21 张官方层数奖励表以及实时热门阵容梯度与主 C / 主坦出装统计。没有金铲铲大数据的持续开放与高质量数据支持，本项目无法实现如此精准的实时上分与资料速查体验。
- 本项目为玩家开源辅助工具，与拳头游戏（Riot Games）、腾讯游戏及金铲铲大数据官方无任何从属或商业合作关系，所有游戏相关名称、图标与数据版权均归原权利方所有。
