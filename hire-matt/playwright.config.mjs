import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/resume/';
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: 'node scripts/preview.mjs',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
  reporter: 'list',
});
