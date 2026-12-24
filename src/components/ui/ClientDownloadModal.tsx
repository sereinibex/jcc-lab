import React, { useState } from 'react';
import { copyTextToClipboard } from '../../engine/clipboard';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react';

interface ClientDownloadModalProps {
  open: boolean;
  onClose: () => void;
}

const SITE_URL = 'https://jcc.74759809.xyz';
const RELEASE_LATEST_URL = 'https://github.com/sereinibex/jcc-lab/releases/latest';
const APK_DOWNLOAD_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-Android.apk';
const IPA_DOWNLOAD_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-unsigned.ipa';
const WIN_ZIP_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-Win64.zip';
const WIN_EXE_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-Setup-1.7.2.exe';

export const ClientDownloadModal: React.FC<ClientDownloadModalProps> = ({ open, onClose }) => {
  const [pwaGuideOpen, setPwaGuideOpen] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!open) return null;

  const handleCopySiteUrl = async () => {
    const ok = await copyTextToClipboard(SITE_URL);
    if (ok) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs pt-12 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-full sm:max-h-[88dvh] w-full max-w-md md:max-w-2xl flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 sm:px-5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
              <Download className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">
                下载 铲研所 · JCC Lab 客户端
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                全离线秒开，首次安装后均支持免重装热更新
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-3">
          {/* Row 1: Android & Windows side by side (naturally equal compact height) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Android APK */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-emerald-600 dark:text-emerald-400">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    Android / 鸿蒙 4.x（APK）
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                    下载直接安装（13.6 MB），支持热更新与相册直存
                  </div>
                </div>
              </div>
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                下载 JccLab-Android.apk
              </a>
            </div>

            {/* Windows Desktop */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                  <Monitor className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    Windows 桌面端（v1.7.2）
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                    内置半透明游戏悬浮置顶窗，Alt + Q 一键显隐
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={WIN_EXE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 rounded-xl bg-[var(--accent-solid)] py-2 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" />
                  安装版 (.exe)
                </a>
                <a
                  href={WIN_ZIP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  解压版 (.zip)
                </a>
              </div>
            </div>
          </div>

          {/* Row 2: Full-width iOS card with 2 clean side-by-side methods */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    iOS / iPadOS（两种安装方式）
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    普通用户直接用方式一添加到主屏幕，仅已有签名工具再选方式二
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPwaGuideOpen((v) => !v)}
                className="md:hidden inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[var(--accent-blue)]"
              >
                {pwaGuideOpen ? '收起' : '展开'}
                {pwaGuideOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
              {/* Method 1: Safari Add to Home Screen */}
              <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-emerald-500/30 bg-[var(--bg-surface)] p-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="shrink-0 whitespace-nowrap rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      推荐 · 免签名
                    </span>
                    <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                      方式一：Safari 添加到主屏幕
                    </span>
                  </div>

                  {pwaGuideOpen && (
                    <ol className="space-y-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      <li className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-solid)] text-[10px] font-bold leading-none text-[var(--accent-solid-fg)]">
                          1
                        </span>
                        <span>
                          用 iPhone 自带 <b className="text-[var(--text-primary)]">Safari 浏览器</b> 打开本站（微信/小红书内请点右上角「···」选在默认浏览器打开）。
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-solid)] text-[10px] font-bold leading-none text-[var(--accent-solid-fg)]">
                          2
                        </span>
                        <span>
                          点底部 <b className="text-[var(--text-primary)]">「分享」</b> 按钮 → 点右下角 <b className="text-[var(--text-primary)]">「查看更多」</b>（旧版 iOS 直接下滑菜单）。
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-solid)] text-[10px] font-bold leading-none text-[var(--accent-solid-fg)]">
                          3
                        </span>
                        <span>
                          点击 <b className="text-[var(--text-primary)]">「添加到主屏幕」</b> → 点右上角「添加」，即可全屏离线秒开、永不掉签。
                        </span>
                      </li>
                    </ol>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopySiteUrl()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition hover:bg-emerald-500/15"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      已复制，去 Safari 粘贴打开
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      复制网址去 Safari 打开
                    </>
                  )}
                </button>
              </div>

              {/* Method 2: Unsigned IPA */}
              <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="shrink-0 whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      进阶 · 需自签
                    </span>
                    <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                      方式二：无签 IPA 客户端
                    </span>
                  </div>

                  <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div>
                      <b>没有签名工具请勿下载！</b>iPhone 无法直接装 <code className="font-mono">.ipa</code>，需先备有：
                      <div className="mt-1 text-[10.5px] leading-relaxed text-[var(--text-secondary)]">
                        • 手机端：<b>巨魔商店</b>、<b>SideStore / LiveContainer</b>、<b>轻松签 / 全能签</b><br />
                        • 电脑端：<b>爱思助手</b>、<b>Sideloadly</b>、<b>AltStore</b>
                      </div>
                    </div>
                  </div>
                </div>

                <a
                  href={IPA_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载无签 IPA（12.9 MB）
                </a>
              </div>
            </div>
          </div>

          {/* Releases Link */}
          <a
            href={RELEASE_LATEST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            前往 GitHub Releases 查看全部历史版本
          </a>
        </div>
      </div>
    </div>
  );
};
