import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
export default defineConfig({
  root: 'web', plugins: [react()], clearScreen: false,
  build: { outDir: '../dist', emptyOutDir: true, assetsDir: '_assets', target: 'es2023', cssTarget: 'chrome120', reportCompressedSize: false, assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  server: { host: '127.0.0.1' },
});
