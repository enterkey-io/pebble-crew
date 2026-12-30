import type { PlaywrightTestOptions, PlaywrightWorkerOptions } from '@playwright/test';
import { trusting } from '../scripts/fixture/disposable-browser';

const { launchOptions, contextOptions } = trusting(process.env.WORKSPACE_TEST_CERTIFICATE!);

/** How a browser reaches the owner that scripts/fixture/disposable-owner.mjs starts. */
export const disposableOwner = {
  ...contextOptions,
  launchOptions,
  colorScheme: 'dark',
  serviceWorkers: 'block',
  baseURL: 'https://127.0.0.1:5445',
  trace: 'retain-on-failure',
  screenshot: 'only-on-failure',
} satisfies Partial<PlaywrightTestOptions & PlaywrightWorkerOptions>;
