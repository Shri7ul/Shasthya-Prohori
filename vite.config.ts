import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const SEED_FILES = ['upazilas', 'clinics', 'scenarios'] as const;

/** Emit readable copies of the seed JSON so Workbox explicitly precaches them. */
function emitSeedJson(): Plugin {
  return {
    name: 'emit-seed-json',
    apply: 'build',
    generateBundle() {
      for (const name of SEED_FILES) {
        const source = readFileSync(resolve(process.cwd(), 'src', 'data', `${name}.json`), 'utf-8');
        this.emitFile({ type: 'asset', fileName: `seed/${name}.json`, source });
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    emitSeedJson(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'স্বাস্থ্য প্রহরী — বন্যার পরে স্বাস্থ্যঝুঁকি',
        short_name: 'স্বাস্থ্য প্রহরী',
        description: 'বন্যা-পরবর্তী ডেঙ্গু, পানিশূন্যতা ও ত্বকের সংক্রমণের ঝুঁকি বোঝার অফলাইন সহায়ক।',
        lang: 'bn',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f4fbf8',
        theme_color: '#0f766e',
        categories: ['health', 'medical'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,json,woff,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
