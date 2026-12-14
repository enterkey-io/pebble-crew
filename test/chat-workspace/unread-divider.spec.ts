import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

test('NEW marks the first pebble message after the saved read position', async ({
  page,
  context,
}) => {
  // Rows 1–28 are pebble messages except every fourth (the owner's), so the
  // first pebble message after row 20 is row 21.
  await installFixture(context, { readCursor: 20 });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const divider = page.getByRole('separator', { name: 'New messages' });
  await expect(divider).toHaveCount(1);
  await expect(page.locator('[data-message-id="21"] .pc-new-divider')).toHaveText('NEW');
});

test('no NEW divider when the chat has been read', async ({ page, context }) => {
  await installFixture(context, { readCursor: 28 });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await expect(page.locator('[data-message-id="28"]')).toBeVisible();
  await expect(page.getByRole('separator', { name: 'New messages' })).toHaveCount(0);
});
