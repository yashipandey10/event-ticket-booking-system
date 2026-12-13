import process from 'node:process';
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:4179',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    channel: process.env.E2E_BROWSER_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: {
    command: 'node --import tsx e2e/serve.mjs',
    url: 'http://127.0.0.1:4179',
    timeout: 180000,
    reuseExistingServer: false,
  },
});
