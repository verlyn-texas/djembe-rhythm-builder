import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const empty = fileURLToPath(new URL('./src/stubs/empty.ts', import.meta.url));

export default defineConfig({
  // Must match the GitHub Pages path: https://verlynfischer.com/djembe-rhythm-builder/
  base: '/djembe-rhythm-builder/',
  resolve: {
    // Optional jsPDF features (HTML and SVG rendering) that this app never uses.
    alias: { html2canvas: empty, canvg: empty, dompurify: empty },
  },
  plugins: [
    react(),
    VitePWA({
      // "prompt": a new version must never reload the page in the middle of an edit.
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Djembe Rhythm Builder',
        short_name: 'Djembe',
        description: 'Compose djembe rhythms. Everything stays on this device.',
        display: 'standalone',
        background_color: '#faf7f2',
        theme_color: '#7a3e1d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg}'] },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
