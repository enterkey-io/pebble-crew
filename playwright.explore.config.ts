import { defineConfig } from '@playwright/test';
import { disposableOwner } from './test/disposable-owner';

/** Leaves a signed-in session for scripts/explore/main.mjs to wander with. */
export default defineConfig({
  outputDir: 'test-results/explore/sign-in',
  testDir: 'test/explore',
  testMatch: 'session.setup.ts',
  timeout: 90000,
  use: disposableOwner,
});
