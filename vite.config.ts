import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const publicIcons = [
  { src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
  { src: 'icons/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
  { src: 'icons/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon-180x180.png'],
      pwaAssets: { config: true },
      manifest: {
        name: 'Slides',
        short_name: 'Slides',
        description: 'Create, edit, and present slide decks. Works offline.',
        theme_color: '#111827',
        background_color: '#0b1120',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        categories: ['productivity', 'office'],
        icons: publicIcons,
        shortcuts: [
          {
            name: 'New deck',
            short_name: 'New deck',
            url: '/?new=1',
            icons: [{ src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        file_handlers: [
          {
            action: '/open',
            accept: { 'application/json': ['.deck', '.json'] },
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'CacheFirst',
            options: {
              cacheName: 'slides-images',
              expiration: { maxEntries: 100, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
  server: {
  host: '0.0.0.0',
  port: 7979,
  strictPort: true,
},
});


