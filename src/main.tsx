import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Register offline service worker; download updates silently in background and activate on next cold launch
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
