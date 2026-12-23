import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './', // relative, so it works from any GitHub Pages sub-folder
  test: { testTimeout: 30_000 }, // whole seasons are played, which takes a while on a busy computer
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg,webp,mp3}'] },
      manifest: {
        name: 'Football League',
        short_name: 'Football',
        description: 'Follow your team through a full league season',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#0a2269',
        theme_color: '#0b2a8f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
