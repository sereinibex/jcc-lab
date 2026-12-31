import React from 'react';

const RELOAD_GUARD_KEY = 'jcc_chunk_recovery_ts';

export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err || '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|MIME type|error loading dynamically imported module/i.test(
    msg,
  );
}

export async function clearAppCachesAndReload(autoGuard = false): Promise<boolean> {
  if (autoGuard) {
    try {
      const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
      if (Date.now() - last < 20_000) {
        return false;
      }
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    // ignore
  }

  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // ignore
  }

  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
  return true;
}

export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await factory();
    } catch (err) {
      if (isChunkLoadError(err)) {
        const reloaded = await clearAppCachesAndReload(true);
        if (reloaded) {
          return await new Promise<{ default: T }>(() => {
            // keep suspended while page reloads
          });
        }
      }
      throw err;
    }
  });
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  reloading: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '', reloading: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message = error instanceof Error ? error.message : String(error || '页面加载异常');
    return { hasError: true, message, reloading: false };
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) {
      void clearAppCachesAndReload(true).then((didReload) => {
        if (didReload) this.setState({ reloading: true });
      });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] p-5">
        <div className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-center shadow-lg space-y-3">
          <div className="text-base font-bold">
            {this.state.reloading ? '正在自动更新页面缓存…' : '页面加载遇到异常'}
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {this.state.reloading
              ? '检测到版本刚刚更新，正在为你重新拉取最新资源，请稍候。'
              : '可能是刚发布新版本导致旧缓存冲突，或当前网络不稳定。点击下方按钮清理缓存即可恢复。'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ reloading: true });
              void clearAppCachesAndReload(false);
            }}
            className="w-full rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-solid-fg)] transition hover:opacity-90"
          >
            一键清缓存并重新加载
          </button>
          {this.state.message && (
            <div className="pt-1 text-[10px] break-all text-[var(--text-muted)]">
              {this.state.message.slice(0, 160)}
            </div>
          )}
        </div>
      </div>
    );
  }
}
