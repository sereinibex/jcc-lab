import React from 'react';
import { Download, ExternalLink, Monitor, Smartphone, X } from 'lucide-react';

interface ClientDownloadModalProps {
  open: boolean;
  onClose: () => void;
}

const RELEASE_LATEST_URL = 'https://github.com/sereinibex/jcc-lab/releases/latest';
const APK_DOWNLOAD_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-Android.apk';
const IPA_DOWNLOAD_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-unsigned.ipa';
const WIN_ZIP_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-Win64.zip';
const WIN_EXE_URL =
  'https://github.com/sereinibex/jcc-lab/releases/latest/download/JccLab-Setup-1.7.0.exe';

export const ClientDownloadModal: React.FC<ClientDownloadModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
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
        <div className="p-4 space-y-3">
          {/* Android APK */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-emerald-600 dark:text-emerald-400">
                <Smartphone className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Android 客户端（安卓 / 鸿蒙 4.x APK）
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  下载直接安装（约 9.3 MB），支持热更新与一键存图到相册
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

          {/* iOS Options: PWA + Unsigned IPA */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                <Smartphone className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  iOS / iPadOS（两种安装方式）
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  不会签名推荐「添加到主屏幕」，会自签/巨魔可装无签 IPA
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-600 dark:text-emerald-400">
                  免签名 · 永不掉签
                </span>
                <span>Safari 添加到主屏幕</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                用 iPhone 自带 <b className="text-[var(--text-primary)]">Safari</b> 打开本站 → 点底部中间「分享」→ 选择「<b className="text-[var(--text-primary)]">添加到主屏幕</b>」，生成独立桌面图标、全屏离线秒开且自动保持最新。
              </p>
            </div>

            <div className="space-y-1.5">
              <a
                href={IPA_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                下载无签 IPA（约 8.7 MB · 原生最流畅）
              </a>
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                进阶推荐：支持 <b className="text-[var(--text-primary)]">巨魔商店（TrollStore）</b> 永久安装，或配合 <b className="text-[var(--text-primary)]">SideStore + LiveContainer / 轻松签 / 个人自签证书</b> 安装使用。
              </p>
            </div>
          </div>

          {/* Windows Desktop */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                <Monitor className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Windows 桌面端（游戏悬浮窗 · v1.7.0）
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
