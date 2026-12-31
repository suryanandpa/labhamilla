import fs from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Drop-in custom logo slot: detected once at dev/build start so the brand mark swaps globally
// with zero code edits and zero runtime 404 requests. Paths resolve relative to this config file
// (not process.cwd()) so builds stay correct when Vite is invoked from a parent directory.
function detectCustomLogo(): string | null {
  const candidates = ['logo.svg', 'logo.png'];
  for (const file of candidates) {
    const absolute = fileURLToPath(new URL('./public/' + file, import.meta.url));
    if (fs.existsSync(absolute)) return './' + file;
  }
  return null;
}

// https://vite.dev/config/
export default defineConfig({
  // Relative base so HashRouter deep links and the PWA work on GitHub Pages subpaths and offline.
  base: './',
  define: {
    __CUSTOM_LOGO__: JSON.stringify(detectCustomLogo()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Precache list comes from ONE source only: Workbox `globPatterns` below (which matches
      // every emitted file, including the public icons + manifest.webmanifest). The plugin still
      // injects `manifest.webmanifest` itself, so `includeAssets` is omitted, manifest icons are
      // not re-added, and the generated manifest is excluded from the glob to avoid duplicates.
      includeManifestIcons: false,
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
        globIgnores: ['manifest.webmanifest'],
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
