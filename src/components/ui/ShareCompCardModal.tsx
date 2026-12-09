import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Copy, Download, Loader2, Moon, Share2, Sun, X } from 'lucide-react';
import type { MetaComp, S19Data } from '../../types/s19';
import {
  generateCompShareCard,
  type GeneratedShareCard,
  type ShareCardTheme,
} from '../../engine/compCardExporter';

interface ShareCompCardModalProps {
  comp: MetaComp | null;
  data: S19Data;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mime = header.match(/data:([^;]+);/)?.[1] || 'image/png';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export const ShareCompCardModal: React.FC<ShareCompCardModalProps> = ({
  comp,
  data,
  onClose,
  onToast,
}) => {
  const [cardTheme, setCardTheme] = useState<ShareCardTheme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  );
  const [loading, setLoading] = useState(false);
  const [card, setCard] = useState<GeneratedShareCard | null>(null);
  const [error, setError] = useState('');

  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const isNativeIOS = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

  useEffect(() => {
    if (!comp) {
      setCard(null);
      setError('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    void generateCompShareCard(comp, data, cardTheme)
      .then((res) => {
        if (!cancelled) setCard(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '生成分享图失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [comp, data, cardTheme]);

  if (!comp) return null;

  const handleSave = async () => {
    if (!card) return;

    // If a future native iOS shell exposes a PhotoSaver plugin, save directly to Photos
    const photoSaver = (
      window as unknown as {
        Capacitor?: {
          Plugins?: {
            PhotoSaver?: { saveImage: (opts: { dataUrl: string }) => Promise<void> };
          };
        };
      }
    ).Capacitor?.Plugins?.PhotoSaver;

    if (isNativeIOS && photoSaver?.saveImage) {
      try {
        await photoSaver.saveImage({ dataUrl: card.dataUrl });
        onToast('已直接保存到系统相册');
        return;
      } catch (err) {
        onToast(err instanceof Error ? err.message : '保存相册失败，请长按图片保存');
        return;
      }
    }

    if (isIOS) {
      onToast('请直接长按上方图片，选择「存储到“照片”」即可存入相册');
      return;
    }

    const a = document.createElement('a');
    a.href = card.dataUrl;
    a.download = card.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onToast('已保存分享图');
  };

  const handleCopyImage = async () => {
    if (!card) return;
    try {
      const blob = dataUrlToBlob(card.dataUrl);
      const ClipboardItemCtor = window.ClipboardItem;
      if (!navigator.clipboard?.write || !ClipboardItemCtor) {
        onToast('当前环境不支持直接复制图片，请点击「保存图片」或长按图片保存');
        return;
      }
      await navigator.clipboard.write([new ClipboardItemCtor({ 'image/png': blob })]);
      onToast('图片已复制到剪贴板，可直接粘贴到微信 / 小红书');
    } catch {
      onToast('复制图片失败，请点击「保存图片」或长按图片保存');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="h-4 w-4 shrink-0 text-[var(--accent-blue)]" />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">
                阵容分享图 · {comp.name}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {isIOS
                  ? '长按下方图片 → 存储到“照片”，即可直接存入相册'
                  : '2× 高清 PNG，可一键保存或复制粘贴到微信 / 小红书'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setCardTheme('light')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                  cardTheme === 'light'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Sun className="h-3 w-3" />
                浅色
              </button>
              <button
                type="button"
                onClick={() => setCardTheme('dark')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                  cardTheme === 'dark'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Moon className="h-3 w-3" />
                深色
              </button>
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
        </div>

        {/* Preview Canvas */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg-subtle)] p-3 sm:p-4 flex items-start justify-center">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-blue)]" />
              <span>正在合成高清一图流卡片...</span>
            </div>
          ) : error ? (
            <div className="py-12 text-center text-xs text-rose-500">{error}</div>
          ) : card ? (
            <img
              src={card.dataUrl}
              alt={`${comp.name} 分享图`}
              style={{ WebkitTouchCallout: 'default', WebkitUserSelect: 'auto' }}
              className="w-full max-w-[560px] rounded-xl shadow-lg select-auto"
            />
          ) : null}
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-4 py-3">
          {isIOS ? (
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              长按上方图片 → 存储到“照片”
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              {card ? `${card.width * 2} × ${card.height * 2} px` : ''}
            </span>
          )}
          <div className="flex items-center gap-2 shrink-0">
            {!isIOS && (
              <button
                type="button"
                onClick={() => void handleCopyImage()}
                disabled={!card || loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-45"
              >
                <Copy className="h-3.5 w-3.5" />
                复制图片
              </button>
            )}
            {!isIOS ? (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!card || loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-4 py-2 text-xs font-semibold text-[var(--accent-solid-fg)] disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                保存分享图
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-4 py-2 text-xs font-semibold text-[var(--accent-solid-fg)]"
              >
                完成
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
