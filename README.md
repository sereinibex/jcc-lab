# 金铲铲 / 云顶之弈 S19 阵容解锁助手

专为手机端优化的 S19（强音对决）全离线工具箱，整合了：

1. **史密奇 9 羁绊求解器**：支持 **强度优先（基于金铲铲大数据）** 与 **好凑优先** 双策略，以及 **补牌模式** / **改阵模式**，完整支持 40 组「合奏」、K/DA 按星级计数、纳什男爵占 2 格、纹章分配与金铲铲/金锅锅自动补缺、一键复制官方 `TFTSet19` 阵容码。
2. **金铲铲 S19 上分阵容（支持免重装热更新）**：接入 `jcc.datatft.com` 金铲铲 19.1 梯度阵容与均名/前四率/登顶率，内置全解锁卡提醒，支持「我的收藏」与手机端点击「刷新最新」热更新远端最新榜单（通过 GitHub Actions 每日定时自动同步）。
3. **全 32 张解锁卡速查**：覆盖 S19 全部 32 位需解锁英雄，按类别筛选（人数/星级、装备触发、霞联动、羁绊累计、经济/特殊、7费终极），可勾选「本局已解锁」并与史密奇求解器实时同步。
4. **自由阵容羁绊试算器**：自由排布阵容并实时统计非独占/独占羁绊与部分解锁卡的达标进度，支持与求解器双向联动。

## 本地运行与手机调试

```bash
npm install
npm run dev -- --host
```

终端会打印局域网 IP（例如 `http://192.168.x.x:5173`），用同一 Wi-Fi 下的 iPhone Safari 打开即可体验。

## 方式一：添加到 iPhone 主屏幕（PWA 全离线，永不掉签）

可将构建产物（`npm run build` 生成的 `dist/` 目录）免费部署到 **Cloudflare Pages**、**Vercel** 或 **GitHub Pages**：

1. 在 iPhone **Safari** 中打开部署地址。
2. 点击底部 **分享** 按钮 → **添加到主屏幕**。
3. 桌面打开即为全屏原生 App 体验，所有头像与计算逻辑均已本地缓存，断网可用。

## 方式二：打包 iOS 无签 `.ipa` 安装包

项目已内置 Capacitor iOS 与 GitHub Actions 自动打包工作流（`.github/workflows/build-ios-ipa.yml`）：

1. 将本仓库推送到 GitHub。
2. 进入仓库 **Actions → Build iOS Unsigned IPA → Run workflow**。
3. 构建完成后下载 Artifact **`S19UnlockHelper-unsigned.ipa`**。
4. 使用 **巨魔商店（TrollStore）** 永久安装，或通过 **AltStore / Sideloadly / 爱思助手** 自签安装到 iPhone。

## 更新赛季静态数据

如需重新拉取并同步最新的 S19 数据与本地头像资产：

```bash
npm run sync-data
```
