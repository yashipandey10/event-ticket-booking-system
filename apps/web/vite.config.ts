import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), 'API_PROXY_TARGET');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': API_PROXY_TARGET || 'http://127.0.0.1:3000',
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./test/setup.ts'],
      include: ['test/**/*.test.{ts,tsx}'],
      coverage: {
        include: ['src/**/*.{ts,tsx}'],
        reporter: ['text', 'lcov', 'json-summary'],
      },
    },
  };
});
