import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Copies the app (PWA) files from the main folder into the built website
const appFiles = [
  'manifest.webmanifest',
  'sw.js',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
];

function pwaFiles() {
  return {
    name: 'pwa-files',
    generateBundle() {
      for (const fileName of appFiles) {
        if (fs.existsSync(fileName)) {
          this.emitFile({ type: 'asset', fileName, source: fs.readFileSync(fileName) });
        } else {
          this.warn(`PWA file missing: ${fileName}`);
        }
      }
    },
  };
}

export default defineConfig({
  base: '/live-pulse/',
  plugins: [react(), pwaFiles()],
});
