import React from 'react';
import { Smartphone, Download, Share } from 'lucide-react';
import { BottomSheet } from './Common';

export const InstallGuideModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="安装到 iPhone 桌面 / 构建 IPA"
      subtitle="无需越狱或外网依赖，支持 100% 离线使用"
    >
      <div className="space-y-4 text-xs leading-relaxed text-slate-300">
        <div className="rounded-xl border border-[#c8a45c]/30 bg-[#c8a45c]/10 p-3.5">
          <div className="mb-1.5 flex items-center gap-2 font-semibold text-[#f3d186]">
            <Smartphone className="h-4 w-4" />
            方式一：Safari 添加到主屏幕（最推荐 · 永不掉签）
          </div>
          <ol className="list-decimal space-y-1 pl-4 text-slate-300">
            <li>用 iPhone 自带的 <b>Safari 浏览器</b> 打开本网页地址。</li>
            <li>
              点击底部工具栏的分享图标 <Share className="inline h-3.5 w-3.5 text-sky-400" /> 。
            </li>
            <li>往下滑选择 <b>「添加到主屏幕」</b> 并确认。</li>
            <li>从桌面图标打开即为全屏原生体验，所有头像与计算均已离线缓存。</li>
          </ol>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3.5">
          <div className="mb-1.5 flex items-center gap-2 font-semibold text-sky-300">
            <Download className="h-4 w-4" />
            方式二：安装原生 iOS .ipa 安装包
          </div>
          <ol className="list-decimal space-y-1 pl-4 text-slate-300">
            <li>
              本项目已内置 <code className="text-amber-300">Capacitor iOS</code> 与 GitHub Actions
              自动化打包脚本（<code className="text-amber-300">.github/workflows/build-ios-ipa.yml</code>）。
            </li>
            <li>
              将代码推送到 GitHub 仓库后，在 <b>Actions → Build iOS Unsigned IPA</b> 中运行一次，即可直接下载{' '}
              <code className="text-emerald-300">S19UnlockHelper-unsigned.ipa</code>。
            </li>
            <li>
              使用 <b>巨魔商店（TrollStore）</b> 永久安装，或使用 <b>AltStore / 爱思助手 / Sideloadly</b> 自签安装。
            </li>
          </ol>
        </div>
      </div>
    </BottomSheet>
  );
};
