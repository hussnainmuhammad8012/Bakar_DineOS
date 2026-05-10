import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron';
import { resolve } from 'path';

export default defineConfig({
  plugins: [
    react(),
    electron([
      {
        // Main process entry file
        entry: 'src/main/index.ts',
        onstart(options) {
          options.startup();
        },
        vite: {
          build: {
            ssr: true,
            outDir: 'dist/main',
          },
          resolve: {
            alias: {
              '@pos/types': resolve(__dirname, '../../packages/types/src/index.ts'),
              '@pos/i18n': resolve(__dirname, '../../packages/i18n/src/index.ts'),
              '@pos/validators': resolve(__dirname, '../../packages/validators/src/index.ts'),
              '@pos/websocket-events': resolve(__dirname, '../../packages/websocket-events/src/index.ts'),
            },
          },
        },
      },
      {
        // Preload script
        entry: 'src/preload/index.ts',
        onstart(options) {
          options.reload();
        },
        vite: {
          build: {
            outDir: 'dist/preload',
          },
        },
      },
    ]),
  ],
  base: './',
  build: {
    outDir: 'dist/renderer',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
      },
    },
  },
  server: {
    port: 5175,
  },
});
