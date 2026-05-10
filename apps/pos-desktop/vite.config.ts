import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron';
import { join } from 'path';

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
            rollupOptions: {
              external: ['better-sqlite3', 'crypto'],
            },
          },
          resolve: {
            alias: {
              '@pos/ipc-contracts': join(__dirname, '../../packages/ipc-contracts/src/index.ts'),
              '@pos/sync-protocol': join(__dirname, '../../packages/sync-protocol/src/index.ts'),
              '@pos/types': join(__dirname, '../../packages/types/src/index.ts'),
              '@pos/validators': join(__dirname, '../../packages/validators/src/index.ts'),
              '@pos/printer': join(__dirname, '../../packages/printer/src/index.ts'),
            },
          },
        },
      },
      {
        entry: 'src/preload/preload.ts',
        onstart(options) {
          // Notify the Renderer-Process to reload the page when the Preload-Process script is built complete.
          options.reload();
        },
        vite: {
          build: {
            outDir: 'dist/preload',
          },
          resolve: {
            alias: {
              '@pos/ipc-contracts': join(__dirname, '../../packages/ipc-contracts/src/index.ts'),
              '@pos/sync-protocol': join(__dirname, '../../packages/sync-protocol/src/index.ts'),
              '@pos/types': join(__dirname, '../../packages/types/src/index.ts'),
              '@pos/validators': join(__dirname, '../../packages/validators/src/index.ts'),
              '@pos/printer': join(__dirname, '../../packages/printer/src/index.ts'),
            },
          },
        },
      },
    ]),
  ],
  build: {
    outDir: 'dist/renderer',
    emptyOutDir: true,
    rollupOptions: {
      external: ['crypto'],
    },
  },
  resolve: {
    alias: {
      '@pos/ipc-contracts': join(__dirname, '../../packages/ipc-contracts/src/index.ts'),
      '@pos/sync-protocol': join(__dirname, '../../packages/sync-protocol/src/index.ts'),
      '@pos/types': join(__dirname, '../../packages/types/src/index.ts'),
      '@pos/validators': join(__dirname, '../../packages/validators/src/index.ts'),
      '@pos/printer': join(__dirname, '../../packages/printer/src/index.ts'),
    },
  },

  server: {
    port: 5174,
  },
});

