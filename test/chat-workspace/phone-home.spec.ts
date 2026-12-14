import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { phoneHome } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

test('on a phone the app opens on home, a chat pushes over it and Back returns home', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'Desktop keeps home as a sidebar beside the chat');
  await installFixture(context);
  await page.goto('/');
  const home = phoneHome(page);
  await expect(home).toBeVisible();
  await expect(home.getByRole('button', { name: 'Your account', exact: true })).toBeVisible();
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();

  await home.getByRole('button', { name: /^Mica .*Bot Chat$/ }).click();
  await expect(home).toBeHidden();
  await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
  await page.goBack();
  await expect(home).toBeVisible();

  // Reloading lands on home again, keeping the chat that was open selected underneath.
  await page.reload();
  await expect(home).toBeVisible();
  await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
});

test('on a phone a chat link opens that chat over home', async ({ page, context }, info) => {
  test.skip(!info.project.use.isMobile, 'Desktop keeps home as a sidebar beside the chat');
  await installFixture(context);
  await page.goto('/#chat=arlo');
  await expect(phoneHome(page)).toBeHidden();
  await expect(page.locator('.pc-chat-identity')).toContainText('Arlo');
  await page.goBack();
  await expect(phoneHome(page)).toBeVisible();
});
