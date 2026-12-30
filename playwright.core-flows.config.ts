import { defineConfig, devices } from '@playwright/test';

const phone = devices['Pixel 7'];
const desktop = { width: 1280, height: 800 };

/** The flows the app can't be without, recorded on every run (docs/PULL_REQUESTS.md). */
export default defineConfig({
  testDir: 'test/core-flows',
  timeout: 90000,
  workers: 1,
  reporter: [['list'], ['./test/core-flows/recordings.ts']],
  use: {
    colorScheme: 'dark',
    serviceWorkers: 'block',
    baseURL: 'https://127.0.0.1:5445',
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.BOT_WEB_TEST_CHROMIUM
      ? { executablePath: process.env.BOT_WEB_TEST_CHROMIUM }
      : {},
  },
  projects: [
    {
      name: 'desktop',
      outputDir: 'test-results/core-flows/desktop',
      use: { viewport: desktop, video: { mode: 'on', size: desktop } },
    },
    {
      name: 'phone',
      outputDir: 'test-results/core-flows/phone',
      use: { ...phone, video: { mode: 'on', size: phone.viewport } },
    },
  ],
});
