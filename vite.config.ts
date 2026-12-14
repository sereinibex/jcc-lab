import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeManifestIcons: false,
      manifest: {
        name: '铲研所 · JCC Lab',
        short_name: '铲研所',
        description: '铲研所 · JCC Lab — 金铲铲 S19 热门阵容、史密奇 9 羁绊求解、全 32 解锁卡与 21 张层数奖励表速查',
        theme_color: '#f6f7f9',
        background_color: '#f6f7f9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          {
            src: './icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: './icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,webp,svg,json}'],
        globIgnores: ['ota/**', 'data/s19-meta.json', 'data/jcc-notices.json'],
        navigateFallbackDenylist: [/^\/ota\//, /^\/api\//],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/data/s19-data.json')) return 'season';
          if (/\/data\/(s19-meta|jcc-notices)\.json$/.test(id)) return 'offline';
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
});
