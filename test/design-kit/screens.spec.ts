import { test, expect, devices, type Page } from '@playwright/test';
import { installFixture } from '../chat-workspace/fixtures';

// Captures the installed app's real screens for owner design review. These are
// evidence for a person to inspect, not a pixel gate.
// Run the iPhone profile in this config's Chromium; installed-iOS WebKit checks live in test:mobile.
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
const iphone = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch };
const label = process.env.DESIGN_KIT_LABEL ?? 'current';
const out = (name: string) => `test-results/design-kit/${label}-${name}.png`;

async function ready(page: Page) {
  await page.goto('/');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.waitForTimeout(600);
}

for (const scheme of ['dark', 'light'] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });
    test('desktop chat', async ({ page, context }) => {
      await installFixture(context);
      await ready(page);
      await page.screenshot({ animations: 'disabled', path: out(`desktop-${scheme}`) });
    });
  });
}

test.describe('phone', () => {
  test.use(iphone);
  test('chat and sidebar', async ({ page, context }) => {
    await installFixture(context);
    await ready(page);
    await page.screenshot({ animations: 'disabled', path: out('phone-chat') });
    await page.getByRole('button', { name: 'Toggle navigation', exact: true }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ animations: 'disabled', path: out('phone-sidebar') });
  });
});
