import { count } from '../../engine/operations';
import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Media } from '@capacitor-community/media';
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
  const isNativePlatform = Capacitor.isNativePlatform();
  const isNativeIOS = isNativePlatform && Capacitor.getPlatform() === 'ios';
  const isNativeAndroid = isNativePlatform && Capacitor.getPlatform() === 'android';
  const hasNativeMediaSave = isNativePlatform && Capacitor.isPluginAvailable('Media');
  const [savingPhoto, setSavingPhoto] = useState(false);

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
    if (!card || savingPhoto) return;

    // 1. Native iOS IPA & Android APK with @capacitor-community/media -> direct silent save to Photos/Gallery!
    if (hasNativeMediaSave) {
      setSavingPhoto(true);
      try {
        if (isNativeAndroid) {
          const albumName = '铲研所';
          const { albums } = await Media.getAlbums();
          let target = albums.find((a) => a.name === albumName);
          if (!target) {
            await Media.createAlbum({ name: albumName });
            const refreshed = await Media.getAlbums();
            target = refreshed.albums.find((a) => a.name === albumName) || refreshed.albums[0];
          }
          await Media.savePhoto({
            path: card.dataUrl,
            ...(target ? { albumIdentifier: target.identifier } : {}),
            fileName: card.filename.replace(/\.png$/i, ''),
          });
        } else {
          // iOS 14+: omitting albumIdentifier uses add-only permission and writes straight to Photos
          await Media.savePhoto({ path: card.dataUrl });
        }
        count('分享',comp.name);onToast('已直接保存到系统相册');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        onToast(msg.includes('denied') ? '请在系统设置中允许访问相册权限' : '保存相册失败，请重试');
      } finally {
        setSavingPhoto(false);
      }
      return;
    }

    // 2. Older iOS IPA shell without Info.plist photo permission (prevent TCC crash)
    if (isNativeIOS) {
      onToast('请安装最新 IPA 以启用一键直接保存到相册');
      return;
    }

    // 3. iOS Safari / Web PWA (iOS sandbox prohibits silent gallery write from JS)
    if (isIOS) {
      onToast('请长按上方图片，选择「存储到“照片”」即可存入相册');
      return;
    }

    // 4. Desktop & Android Web -> direct PNG download
    const a = document.createElement('a');
    a.href = card.dataUrl;
    a.download = card.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    count('分享',comp.name);onToast('已保存分享图');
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
      count('分享',comp.name);onToast('图片已复制到剪贴板，可直接粘贴到微信 / 小红书');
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
                {hasNativeMediaSave
                  ? '点击下方按钮直接存入系统相册'
                  : isNativeIOS
                    ? '请更新至最新 IPA 后即可一键存入相册'
                    : isIOS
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
              style={
                isNativeIOS && !hasNativeMediaSave
                  ? { WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }
                  : { WebkitTouchCallout: 'default', WebkitUserSelect: 'auto' }
              }
              className="w-full max-w-[560px] rounded-xl shadow-lg select-auto"
            />
          ) : null}
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-4 py-3">
          {!hasNativeMediaSave && isIOS ? (
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {isNativeIOS ? '更新最新 IPA 后支持一键存相册' : '长按上方图片 → 存储到“照片”'}
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              {card ? `${card.width * 2} × ${card.height * 2} px` : ''}
            </span>
          )}
          <div className="flex items-center gap-2 shrink-0">
            {!isIOS && !isNativePlatform && (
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
            {hasNativeMediaSave || !isIOS ? (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!card || loading || savingPhoto}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-4 py-2 text-xs font-semibold text-[var(--accent-solid-fg)] disabled:opacity-45"
              >
                {savingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {hasNativeMediaSave ? '保存到相册' : '保存分享图'}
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
