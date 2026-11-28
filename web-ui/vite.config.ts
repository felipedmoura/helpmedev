import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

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
  plugins: [react(), tailwindcss()],
  resolve: { alias },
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
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    include: ['app/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
