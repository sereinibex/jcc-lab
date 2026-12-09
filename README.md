# 铲研所 · JCC Lab

面向 **金铲铲之战** 玩家的跨平台全离线对局工具箱（支持 **Web PWA 在线直开**、**Android APK**、**iOS 无签 IPA** 与 **Windows 桌面悬浮窗**），当前完整适配 **S19 强音对决** 赛季。应用采用浅白 / 深黑双主题，全部静态数据与图标均随包离线缓存，支持 **实时榜单数据** 与 **Android / iOS / Windows 全端离线 UI 热更新（OTA）**，安装一次即可免重装持续同步新功能与新页面。

- **在线网页版（PWA 全离线）**：**[https://jcc.74759809.xyz](https://jcc.74759809.xyz)**（托管于 Cloudflare Pages，推送更新自动上线；iPhone Safari 点「分享 → 添加到主屏幕」即可免签永不掉签使用）
- **安装包下载**：**[GitHub Releases (`v1.6.0`)](https://github.com/sereinibex/jcc-lab/releases/latest)**

---

## 核心功能

### 1. 热门上分阵容（每日自动同步 + 热更新）
- **实时榜单数据 & 版主推荐**：自动同步金铲铲大数据当日梯度评级（`S / A / B / C`）、平均排名、前四率、登顶率、出场率、玩法流派与成型阵容；支持 **「版主推荐」** 精选阵容与高清一图流实时同步（由 Cloudflare Pages Functions + KV 托管，全端打开即可见）。
- **官方金铲铲阵容码**：直接抓取官方 `【阵容码】#...#...`，点击即可复制导入金铲铲游戏客户端。
- **官方 4×7 六边形推荐站位棋盘**：每套阵容均内置官方 4×7 棋格站位坐标，支持 **「成型站位 / 前期过渡」** 一键切换，按费用着色边框并展示弈子星级与携带装备，点击头像或装备即可直接弹出详情与合成公式。
- **官方前期过渡与中文运营思路**：直接同步金铲铲大数据官方前期过渡弈子（含推荐装备、激活羁绊与「带入试算」快捷入口）以及中文开局思路、核心要点和前 / 中 / 后期运营攻略。
- **推荐强化符文**：解析阵容推荐海克斯符文（附带 `S / A / B / C / D` 强度评级，点击查看效果）。
- **主 C / 副 C / 主坦标注**：在成型弈子头像卡片上直接标出核心定位（`主C / 坦 / C`）、追三星标识及推荐装备，界面简洁不重复堆叠。
- **双端自适应视图 & 双源热更新**：
  - **移动端（iOS / 手机网页）**：采用紧凑折叠手风琴卡片，收起态即可一屏浏览多套阵容的评级、均名、前四率、微缩头像条并一键 `复制码`，点击展开完整站位与攻略详情。
  - **桌面端 / 宽屏**：左侧可搜索筛选列表 + 右侧完整详情工作台。
  - 内置 GitHub Raw 优先 + jsDelivr CDN 容灾双源拉取，点击顶部「同步阵容」无需重装即可获取当日最新数据。

### 2. 史密奇 9 羁绊求解器
- **双策略 + 双模式**：支持 **「强度优先」**（联动实时大数据权重评分）与 **「好凑优先」** 两种排序策略，以及 **「补牌模式」**（从当前散牌出发补全 9 羁绊）与 **「改阵模式」**（从已有阵容出发锁定核心棋子计算最小换牌方案，支持从热门阵容一键「改阵解锁史密奇」）。
- **S19 全机制精确建模**：
  - 支持 **40 组「合奏」** 羁绊派生与切换；
  - 精确按 **K/DA 弈子总星级** 计数羁绊；
  - 自动处理 **纳什男爵占 2 人口格** 限制；
  - 支持 **22 种转职纹章** 持有者校验，以及金铲铲 / 金锅锅 / 冠冕自动补齐空缺羁绊。
- **Web Worker 后台求解**：复杂搜索在独立 Worker 线程执行，不阻塞 UI 操作。

### 3. S19 全量离线资料库、符文强度榜 & D 牌概率计算器
- **离线全集**：本地完整打包 **94 张单卡**、**48 个羁绊**、**156 件装备（含散件自由组合试算合成）**、**357 个强化符文**、**22 个转职纹章** 以及 **320 张离线高清图标**。
- **海克斯符文强度评级**：内置 S19 海克斯符文评级数据，支持按 **`S / A / B / C / D`** 强度筛选、按白银 / 黄金 / 棱彩与出现回合（`2-1 / 3-2 / 4-2`）过滤，并支持强度优先排序。
- **21 张官方层数奖励表**：完整收录高能流行热力值、真实伤害珠光贵气、萨勒芬妮、8 比特音乐、探戈彩蛋、节拍降临及 15 个随机奖励符文，精确标注每档所有卡类 / 英雄奖励的**星级与张数**（如 `1★ 2费卡 ×1张`、`2★ 5费卡 ×1张`、`1★ 崔斯特 ×27张`）、道具数量及骰子点数条件。
- **S19 D 牌概率计算器**：在「图鉴 → 概率与机制」中提供交互式卡池计算器，结合 S19 精确卡池张数与商店刷新概率，实时计算目标 2★ / 3★ 命中率、期望花费金币及多档预算对比曲线。

### 4. 官方更新与热修公告（每 4 小时自动同步）
- **官网直抓与红点提醒**：每 4 小时自动检查并同步《金铲铲之战》官网最新**问题修复 / 热修 / 版本平衡**公告，顶部「更新公告」按钮支持未读红点提醒，并在「上分阵容」顶部提供最新热修快捷入口。
- **交互式公告详情**：支持按关键词（英雄 / 羁绊 / 符文）搜索、`⇒` 数值改动高亮，以及正文内 S19 弈子 / 羁绊一键点击查看详情。

### 5. 全 32 张解锁卡速查 & 自由羁绊试算器
- **32 解锁卡速查**：按费用 / 解锁条件检索全部需解锁弈子，勾选「本局已解锁」可实时同步至史密奇求解器，热门阵容详情页内也会自动高亮标注本阵容包含的解锁卡及解锁条件。
- **自由羁绊试算器**：自由增删与调整棋盘阵容，实时计算非独占 / 独占羁绊档位与解锁卡达标进度。

### 6. Windows 桌面端 & 游戏内悬浮置顶窗
- 基于 Electron 构建桌面端（单实例互斥锁），采用双栏工作台布局并支持 **`Alt + Q`** 全局快捷键快速显隐。
- 一键切换为**半透明悬浮置顶卡片**，支持自由调节窗口大小、界面缩放字号（`0.85x–1.5x`）与三档透明度，在游戏上方随时切换查热门阵容、4×7 站位、层数奖励表、解锁进度、资料库与史密奇求解。

---

## 使用与下载

| 平台 | 推荐方式 | 说明 |
| --- | --- | --- |
| **Web / 手机 PWA** | 访问 **[https://jcc.74759809.xyz](https://jcc.74759809.xyz)** | 托管于 Cloudflare Pages，支持全离线 PWA；iPhone Safari「分享 → 添加到主屏幕」即可免签永不掉签使用 |
| **Android APK** | 下载 **[JccLab-Android.apk](https://github.com/sereinibex/jcc-lab/releases/latest)** | 兼容安卓与鸿蒙 4.x 手机，下载直接安装；内置**离线 OTA 免重装热更**与一键保存分享图至系统相册 |
| **iOS 无签包** | 下载 **[JccLab-unsigned.ipa](https://github.com/sereinibex/jcc-lab/releases/latest)** | 首次通过巨魔商店（TrollStore）永久安装或 AltStore / Sideloadly / 爱思助手自签安装后，后续页面与功能更新支持**离线 OTA 免重装热更**与一键保存分享图至相册 |
| **Windows 桌面端** | 下载 **`JccLab-Win64.zip`** 或 **`JccLab-Setup-1.6.0.exe`** | 便携版解压即运行 `JccLab.exe`，安装版提供中文向导与快捷方式；内置**离线 OTA 热更新与异常自动回退**，无需频繁重下安装包 |

---

## 自动化维护与双端热更新机制

仓库针对长期多赛季维护设计，数据同步、OTA 热更与多端打包均已流水线化：

- **双端离线优先 OTA 热更新（方案 B）**：
  - 每次 `npm run build` 自动生成全量资源哈希清单（`dist/ota/manifest.json`）与更新包（`dist/ota/bundle.zip`），由 Cloudflare Pages 托管于 `https://jcc.74759809.xyz/ota/`。
  - **iOS IPA**（基于 `@capgo/capacitor-updater`）与 **Windows 桌面端**（Electron 主进程校验 SHA-256 并原子解压到用户目录）平时从本地离线包秒开，后台检测到新版本并静默下载完毕后提示「**发现新版资源 · 点击热更新**」（点按即原地刷新，或下次启动自动生效），异常启动自动回退至上一可用版本。
- **每日自动同步上分榜单与符文评级**：[`.github/workflows/sync-jcc-meta.yml`](.github/workflows/sync-jcc-meta.yml) 每日北京时间 `06:00` 与 `18:00` 自动运行 `scripts/sync-jcc-meta.mjs`，抓取最新阵容梯度、官方金铲铲阵容码、4×7 棋盘站位坐标、前期过渡阵容、中文运营思路、阵容推荐符文及 S19 符文强度评级，更新至 `public/data/s19-meta.json` 和 `src/data/s19-meta.json`（提交带 `[skip ci]`）。
- **每 4 小时自动同步官网公告**：[`.github/workflows/sync-jcc-notices.yml`](.github/workflows/sync-jcc-notices.yml) 按 `10 */4 * * *` 每 4 小时自动运行 `scripts/sync-jcc-notices.mjs`，检查《金铲铲之战》官网最新热修、问题修复与版本更新公告，仅在存在新公告时提交至 `public/data/jcc-notices.json` 与 `src/data/jcc-notices.json`（提交带 `[skip ci]`）。
- **静态赛季资料同步**：赛季更新或平衡调整时运行 `npm run sync-data`（`scripts/fetch-s19-data.mjs`），一键刷新英雄、羁绊、装备、符文、21 张奖励表与离线图标资源。
- **Web 与 OTA 包自动部署**：`main` 分支的非 `[skip ci]` 提交由 Cloudflare Pages 自动构建并同时更新线上网站与 `https://jcc.74759809.xyz/ota/` 热更源。
- **原生壳按需打包**：
  - Android 签名端（`.apk`）：[`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml)（手动触发或发布 `v*` Tag 时打包 `JccLab-Android.apk`）。
  - iOS 无签端（`.ipa`）：[`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml)（手动触发或发布 `v*` Tag 时打包 `JccLab-unsigned.ipa`）。
  - Windows 桌面端（`.zip` + `.exe`）：[`.github/workflows/build-windows-exe.yml`](.github/workflows/build-windows-exe.yml)（手动触发或发布 `v*` Tag 时打包）。

---

## 技术栈与项目结构

- **前端与 PWA**：React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + `vite-plugin-pwa` + Lucide Icons
- **跨端封装**：Capacitor 7（iOS） / Electron（Windows 桌面与悬浮窗）
- **测试**：Vitest（`npm test`）

```text
├── desktop/                     # Electron 主进程、OTA ZIP 解压与桌面打包配置
│   ├── main.cjs
│   ├── otaZip.cjs
│   ├── preload.cjs
│   └── package.json
├── public/                      # 静态图标、PWA 清单及热更新 s19-meta.json / jcc-notices.json
├── scripts/
│   ├── fetch-s19-data.mjs       # 抓取全量 S19 静态资料、21 张奖励表与离线图标
│   ├── sync-jcc-meta.mjs        # 抓取 JCC 实时榜单、阵容码、4×7 站位、过渡攻略与符文评级
│   ├── sync-jcc-notices.mjs     # 抓取《金铲铲之战》官网更新、热修与平衡调整公告
│   ├── build-ota-bundle.mjs     # 生成 dist/ota/manifest.json 与 dist/ota/bundle.zip 热更包
│   └── generate-icons.mjs       # 生成多端图标资产
└── src/
    ├── components/
    │   ├── desktop/             # 桌面端游戏内悬浮置顶窗 (FloatingOverlayCard.tsx)
    │   ├── tabs/                # 史密奇、上分阵容、图鉴、解锁、试算器五大主视图
    │   └── ui/                  # 4×7 六边形棋盘、奖励表、公告抽屉、D 牌概率计算器等组件
    ├── data/                    # 内置 s19-data.json、s19-meta.json 与 jcc-notices.json
    ├── engine/                  # 求解器、Web Worker、阵容分析、D 牌概率与数据/OTA 热更新
    └── types/                   # S19 数据、榜单、公告与桌面桥接类型定义
```

---

## 本地开发与构建

```bash
# 安装 Web 端依赖
npm install

# 启动本地开发服务器（局域网手机调试可加 --host）
npm run dev

# 运行单元测试（Vitest）
npm test

# 构建 Web 生产产物（输出 dist/）
npm run build

# 手动同步静态全量资料 / 实时榜单 / 官方更新公告
npm run sync-data
npm run sync-meta
npm run sync-notices
```

Windows 桌面端本地调试（需先在根目录执行 `npm run build`）：

```bash
cd desktop
npm install
npm start
```

---

## 致谢与免责声明

- 特别感谢 **[金铲铲大数据（jcc.datatft.com）](https://jcc.datatft.com/)** 长期提供权威、及时且结构完整的金铲铲 S19 单卡属性、羁绊详情、装备合成、强化符文及强度评级、21 张官方层数奖励表、实时阵容梯度、官方阵容码、4×7 推荐站位与过渡攻略支持；版本更新与热修公告同步自《金铲铲之战》官方网站（`jcc.qq.com`）。
- 本项目为玩家开源非营利辅助工具，与拳头游戏（Riot Games）、腾讯游戏及金铲铲大数据官方无任何从属或商业合作关系，所有游戏相关名称、图标与数据版权均归原权利方所有。
