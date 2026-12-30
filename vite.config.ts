import fs from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Drop-in Director logo slot (DESIGN.md v3.0 §10): detected once at dev/build start so the
// brand mark swaps globally with zero code edits and zero runtime 404 requests.
function detectCustomLogo(): string | null {
  const candidates = ['public/logo.svg', 'public/logo.png'];
  for (const file of candidates) {
    if (fs.existsSync(file)) return './' + file.slice('public/'.length);
  }
  return null;
}

// https://vite.dev/config/
export default defineConfig({
  // Relative base so HashRouter deep links and the PWA work on GitHub Pages subpaths and offline (DEC-006).
  base: './',
  define: {
    __CUSTOM_LOGO__: JSON.stringify(detectCustomLogo()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Labhamilla: Kerala DHSE Virtual Science Lab',
        short_name: 'Labhamilla',
        description:
          'Free, open-source, offline-first virtual science laboratory for the Kerala SCERT / DHSE Higher Secondary practical syllabus.',
        lang: 'en',
        dir: 'ltr',
        theme_color: '#FFF8F0',
        background_color: '#FFF8F0',
        display: 'standalone',
        start_url: './',
        scope: './',
        categories: ['education', 'science'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the full shell: HTML, JS, CSS, bundled WOFF2 fonts, icons, lazy catalog chunks and JSON.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2,json,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@data': fileURLToPath(new URL('./data', import.meta.url)),
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
  },
});
