import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  PlusSquare,
  Share,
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
    try {
      await navigator.clipboard.writeText(SITE_URL);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      /* ignore clipboard error */
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md md:max-w-3xl flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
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
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
            {/* Left Column: Android + Windows (direct downloads visible without scrolling on desktop) */}
            <div className="flex flex-col gap-3.5">
              {/* Android APK */}
              <div className="flex flex-1 flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-emerald-600 dark:text-emerald-400">
                    <Smartphone className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      Android 客户端（安卓 / 鸿蒙 4.x APK）
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      下载直接安装（约 13.6 MB），支持热更新与一键存图到相册
                    </div>
                  </div>
                </div>
                <a
                  href={APK_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载 JccLab-Android.apk
                </a>
              </div>

              {/* Windows Desktop */}
              <div className="flex flex-1 flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                    <Monitor className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      Windows 桌面端（游戏悬浮窗 · v1.7.2）
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      内置半透明游戏悬浮置顶卡，Alt + Q 一键显隐
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={WIN_EXE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1 rounded-xl bg-[var(--accent-solid)] py-2.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5" />
                    安装版 (.exe)
                  </a>
                  <a
                    href={WIN_ZIP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    解压版 (.zip)
                  </a>
                </div>
              </div>
            </div>

            {/* Right Column: iOS Options (Step-by-step PWA Guide + Gated Unsigned IPA) */}
            <div className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    iOS / iPadOS（两种方式）
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    普通用户直接按方式一添加到桌面，仅懂自签再选方式二
                  </div>
                </div>
              </div>

              {/* Method 1: Safari Add to Home Screen with visual steps */}
              <div className="rounded-xl border border-emerald-500/30 bg-[var(--bg-surface)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      推荐 · 免签名
                    </span>
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      方式一：Safari 添加到主屏幕
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPwaGuideOpen((v) => !v)}
                    className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[var(--accent-blue)] hover:underline"
                  >
                    {pwaGuideOpen ? '收起指引' : '操作指引'}
                    {pwaGuideOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {pwaGuideOpen && (
                  <ol className="space-y-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    <li className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-solid)] text-[10px] font-bold text-[var(--accent-solid-fg)]">
                        1
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div>
                          用 iPhone 自带 <b className="inline-flex items-center gap-0.5 text-[var(--text-primary)]"><Compass className="inline h-3 w-3 text-[var(--accent-blue)]" />Safari 浏览器</b> 打开本站（微信/小红书内请点右上角「···」选「在默认浏览器打开」）。
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopySiteUrl()}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                        >
                          {copiedUrl ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" />
                              已复制网址，去 Safari 粘贴打开
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              复制网址：jcc.74759809.xyz
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-solid)] text-[10px] font-bold text-[var(--accent-solid-fg)]">
                        2
                      </span>
                      <span>
                        点 Safari 底部的 <b className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[var(--text-primary)]"><Share className="inline h-3 w-3 text-[var(--accent-blue)]" />分享</b> 按钮 → 点右下角 <b className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[var(--text-primary)]"><ChevronDown className="inline h-3 w-3" />查看更多</b>（旧版 iOS 直接下滑菜单）。
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-solid)] text-[10px] font-bold text-[var(--accent-solid-fg)]">
                        3
                      </span>
                      <span>
                        找到并点击 <b className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[var(--text-primary)]"><PlusSquare className="inline h-3 w-3 text-emerald-500" />添加到主屏幕</b> → 点右上角「添加」，即可全屏离线秒开、永不掉签。
                      </span>
                    </li>
                  </ol>
                )}
              </div>

              {/* Method 2: Unsigned IPA with clear warning */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    进阶 · 需自签
                  </span>
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    方式二：无签 IPA 客户端（原生最流畅）
                  </span>
                </div>

                <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div>
                    <b>手机没有签名工具请勿下载！</b>iPhone 无法直接安装 <code className="font-mono">.ipa</code>，必须先有：
                    <div className="mt-0.5 text-[10.5px] text-[var(--text-secondary)]">
                      • 手机端：<b>巨魔商店（TrollStore）</b>、<b>SideStore / LiveContainer</b>、<b>轻松签 / 全能签</b><br />
                      • 电脑端：<b>爱思助手</b>、<b>Sideloadly</b>、<b>AltStore</b>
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
                  我已有签名工具，下载 JccLab-unsigned.ipa（约 12.9 MB）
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
