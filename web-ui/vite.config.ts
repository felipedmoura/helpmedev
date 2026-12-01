import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defaultClientConditions } from 'vite';
import { defineConfig } from 'vitest/config';

import { agentFilesInDev, prerender } from './build/prerender';
import { pwa } from './build/pwa';

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Keep in sync with "paths" in tsconfig.app.json.
const alias = {
  _app: dir('./app'),
  _api: dir('./src/api'),
  _ui: dir('./src/components/ui'),
  _layout: dir('./src/components/layout'),
  _config: dir('./src/config'),
  _enums: dir('./src/enums'),
  _features: dir('./src/features'),
  _hooks: dir('./src/hooks'),
  _i18n: dir('./src/i18n'),
  _models: dir('./src/types/models'),
  _state: dir('./src/state'),
  _types: dir('./src/types'),
  _test: dir('./test'),
  _utils: dir('./src/utils'),
};

export default defineConfig({
  plugins: [react(), tailwindcss(), prerender({ alias, siteUrl: process.env.VITE_SITE_URL }), agentFilesInDev(), pwa()],
  resolve: {
    alias,
    // onnxruntime-web (smart search, ADR 0026): use the build that expects its WebAssembly binary from outside. The
    // default build makes the bundler emit a 14 MB .wasm into assets/, which the service worker would precache for
    // everyone; here the binary is only ever downloaded when someone turns the feature on.
    conditions: [...defaultClientConditions, 'onnxruntime-web-use-extern-wasm'],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // `web-ui` is the Compose service name used by the e2e container.
    allowedHosts: ['localhost', 'web-ui'],
    proxy: {
      // Same-origin in development, mirroring the nginx proxy in production.
      '/api': { target: process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:8000', changeOrigin: false },
    },
  },
  build: {
    sourcemap: false,
    target: 'es2023',
    rolldownOptions: {
      output: {
        // Stable vendor chunks: cached across deploys and downloaded in parallel with app code.
        // Libraries only used by lazily loaded tools (forms, zod) stay in those tools' chunks.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/, priority: 20 },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/, priority: 20 },
            {
              name: 'i18n',
              test: /node_modules[\\/](i18next|react-i18next|i18next-browser-languagedetector)[\\/]/,
              priority: 20,
            },
            { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    include: ['app/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}', 'build/**/*.test.ts'],
    restoreMocks: true,
    // The sidebar lists every tool (a product rule), so each rendered page is heavier in jsdom.
    testTimeout: 30_000,
    // The first page render in each file is heavy (the sidebar lists every tool); too many parallel workers on a
    // shared machine starve each other and time out.
    maxWorkers: 4,
  },
});
