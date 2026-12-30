import type { PlaywrightTestOptions, PlaywrightWorkerOptions } from '@playwright/test';

const { BOT_WEB_TEST_CHROMIUM, WORKSPACE_TEST_CERTIFICATE_KEY } = process.env;

/**
 * How a browser reaches the owner that scripts/test-owner-browser.mjs starts.
 *
 * The browser trusts that owner's own certificate. With ignoreHTTPSErrors alone, Chromium retries a
 * request after every refused connection and can give up on a slow stylesheet.
 */
export const disposableOwner = {
  colorScheme: 'dark',
  serviceWorkers: 'block',
  baseURL: 'https://127.0.0.1:5445',
  ignoreHTTPSErrors: true, // For the requests a test makes outside the browser.
  trace: 'retain-on-failure',
  screenshot: 'only-on-failure',
  launchOptions: {
    args: [`--ignore-certificate-errors-spki-list=${WORKSPACE_TEST_CERTIFICATE_KEY}`],
    ...(BOT_WEB_TEST_CHROMIUM ? { executablePath: BOT_WEB_TEST_CHROMIUM } : {}),
  },
} satisfies Partial<PlaywrightTestOptions & PlaywrightWorkerOptions>;
