import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/djembe-rhythm-builder/';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: url, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'webkit', use: { ...devices['iPad Pro 11 landscape'] } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'], hasTouch: true } },
  ],
});
