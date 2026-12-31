import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import {
  AppErrorBoundary,
  clearAppCachesAndReload,
  isChunkLoadError,
} from './components/ui/AppErrorBoundary';
import './index.css';

// Guard against stale lazy-chunk hashes after a silent SW upgrade
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  void clearAppCachesAndReload(true);
});

window.addEventListener('unhandledrejection', (event) => {
  if (isChunkLoadError(event.reason)) {
    event.preventDefault();
    void clearAppCachesAndReload(true);
  }
});

// Register offline service worker; activate silently in background so next launch is always latest without interrupting mid-session
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkUpdate = () => {
        if (!document.hidden) {
          void registration.update().catch(() => {});
        }
      };
      document.addEventListener('visibilitychange', checkUpdate);
      window.setInterval(checkUpdate, 15 * 60 * 1000);
    },
  });
}

(window as unknown as { __JCC_BOOTED__?: boolean }).__JCC_BOOTED__ = true;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);
