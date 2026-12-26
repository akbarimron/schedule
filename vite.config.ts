import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { lang } from './scripts/lang.ts';
import en from './web/lang/en.ts';
export default defineConfig({
  root: 'web', plugins: [lang(en), react()], clearScreen: false,
  build: { outDir: '../dist', emptyOutDir: true, assetsDir: '_assets', target: 'es2023', cssTarget: 'chrome120', reportCompressedSize: false, assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  server: { host: '127.0.0.1' },
});
