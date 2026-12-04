import { defineConfig } from '@playwright/test';

const port = 4174;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 2,
  use: { baseURL, browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  webServer: { command: `node tools/serve.js --port ${port}`, url: baseURL },
});
