import { defineConfig } from '@playwright/test';
import { disposableOwner } from './playwright.disposable-owner';

export default defineConfig({
  outputDir: 'test-results/owner',
  testDir: 'test/owner-browser',
  timeout: 90000,
  workers: 1,
  use: { ...disposableOwner, viewport: { width: 1440, height: 1000 } },
});
