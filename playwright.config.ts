import { defineConfig } from '@playwright/test';
import { trusting } from './scripts/fixture/disposable-browser';

/** The certificate docs/TESTING.md creates for this suite's servers. */
const { launchOptions, contextOptions } = trusting('/tmp/bot-web-test-tls/cert.pem');

export default defineConfig({
  testDir: 'test/browser',
  timeout: 60_000,
  workers: 1,
  use: {
    ...contextOptions,
    launchOptions,
    baseURL: 'https://127.0.0.1:5443',
    viewport: { width: 1440, height: 1000 },
    trace: 'off',
  },
});
