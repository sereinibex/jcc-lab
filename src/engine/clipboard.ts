import { Capacitor } from '@capacitor/core';

interface CapacitorClipboardPlugin {
  write: (options: { string: string }) => Promise<void>;
}

function getNativeClipboardPlugin(): CapacitorClipboardPlugin | null {
  try {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Clipboard')) {
      const cap = (
        window as unknown as {
          Capacitor?: { Plugins?: { Clipboard?: CapacitorClipboardPlugin } };
        }
      ).Capacitor;
      if (cap?.Plugins?.Clipboard?.write) {
        return cap.Plugins.Clipboard;
      }
    }
  } catch {
    // ignore plugin lookup errors
  }
  return null;
}

function isAndroidEnv(): boolean {
  try {
    if (Capacitor.getPlatform() === 'android') return true;
  } catch {
    // ignore
  }
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
}

function execCommandCopy(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;
  const activeEl = document.activeElement as HTMLElement | null;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.setAttribute('aria-hidden', 'true');
  ta.style.position = 'fixed';
  ta.style.top = '0';
  ta.style.left = '0';
  ta.style.width = '2px';
  ta.style.height = '2px';
  ta.style.padding = '0';
  ta.style.border = '0';
  ta.style.outline = '0';
  ta.style.opacity = '0.01';
  ta.style.fontSize = '16px';
  ta.style.pointerEvents = 'none';
  document.body.appendChild(ta);

  let copied = false;
  try {
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, text.length);
    copied = document.execCommand('copy');
    // Some OEM Android WebViews refuse copy on readonly inputs; retry once without readonly
    if (!copied) {
      ta.removeAttribute('readonly');
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, text.length);
      copied = document.execCommand('copy');
    }
  } catch {
    copied = false;
  } finally {
    if (ta.parentNode) {
      ta.parentNode.removeChild(ta);
    }
    if (activeEl && typeof activeEl.focus === 'function' && activeEl !== document.body) {
      try {
        activeEl.focus({ preventScroll: true });
      } catch {
        // ignore focus restore errors
      }
    }
  }
  return copied;
}

async function tryNavigatorClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reliable cross-platform clipboard writer for Android Capacitor WebView,
 * HarmonyOS / OEM browsers (WeChat, Xiaohongshu, Quark, UC), iOS Safari/PWA, and desktop.
 *
 * On Android WebView (`http://localhost` or restricted WebView permissions),
 * `navigator.clipboard.writeText` often rejects and awaiting it can expire the
 * synchronous user-gesture token. Running `execCommand('copy')` synchronously
 * first on Android guarantees the click gesture is intact.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  const nativePlugin = getNativeClipboardPlugin();
  if (nativePlugin) {
    try {
      await nativePlugin.write({ string: text });
      return true;
    } catch {
      // fall through to WebView strategies
    }
  }

  const preferSyncFirst =
    isAndroidEnv() || (typeof window !== 'undefined' && window.isSecureContext === false);

  if (preferSyncFirst) {
    if (execCommandCopy(text)) return true;
    return tryNavigatorClipboard(text);
  }

  if (await tryNavigatorClipboard(text)) return true;
  return execCommandCopy(text);
}
