import { defineConfig } from '@playwright/test';

// Uses the Chrome already installed on the machine, so no browser download is needed.
// No Chrome? Run `pnpm exec playwright install chromium` and set PW_CHANNEL=chromium.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5174',
    channel: process.env.PW_CHANNEL ?? 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm exec vite --port 5174 --strictPort --bypass-lock',
    url: 'http://localhost:5174',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
