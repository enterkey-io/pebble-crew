import { test, expect, type Locator } from '@playwright/test';
import { installFixture } from './fixtures';
import { submitMessage } from '../composer';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const box = async (locator: Locator) => (await locator.boundingBox())!;

test('a chat error floats below the header without covering its controls', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await page.route('**/v1/rpc', async (route) => {
    if (route.request().postDataJSON().operation === 'chat.send')
      return route.fulfill({ status: 500, json: { code: 'REQUEST_FAILED' } });
    await route.fallback();
  });
  await page.goto('/');
  const field = page.getByRole('textbox', { name: 'Message', exact: true });
  await expect(field).toBeEnabled();
  await field.fill('Hello');
  await submitMessage(page);
  const notice = page.getByRole('alert').filter({ hasText: 'may not have been sent' });
  await expect(notice).toBeVisible();
  await expect(notice).toHaveCSS('backdrop-filter', 'blur(20px)');
  const area = await box(notice);
  for (const control of [
    page.locator('.pc-chat-identity'),
    page.getByRole('button', { name: 'Refresh', exact: true }),
  ])
    expect(overlaps(area, await box(control))).toBe(false);
  expect(area.y).toBeGreaterThanOrEqual((await box(page.locator('.pc-chat-identity'))).y);
  // It sits above the top fade, so it reads at full strength.
  const stack = page.locator('.pc-chat-notices');
  expect(Number(await stack.evaluate((node) => getComputedStyle(node).zIndex))).toBeGreaterThan(
    Number(
      await page
        .locator('.pc-chat-stage')
        .evaluate((node) => getComputedStyle(node, '::before').zIndex),
    ),
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await notice.getByRole('button', { name: 'Dismiss error', exact: true }).click();
  await expect(notice).toHaveCount(0);
});

test('failing approval checks back off quietly and keep the chat usable', async ({
  page,
  context,
}) => {
  await installFixture(context);
  let failing = true;
  let reads = 0;
  await page.route('**/v1/rpc', async (route) => {
    const { operation } = route.request().postDataJSON();
    if (operation === 'chat.approvals') {
      reads++;
      if (failing) return route.fulfill({ status: 500, json: { code: 'REQUEST_FAILED' } });
    }
    await route.fallback();
  });
  await page.goto('/');
  const field = page.getByRole('textbox', { name: 'Message', exact: true });
  await expect(field).toBeEnabled();
  const quiet = page.getByRole('status').filter({ hasText: "Can't check approval requests" });
  await expect(quiet).toBeVisible();
  await expect(page.locator('.banner[role="alert"]')).toHaveCount(0);
  await expect(field).toBeEnabled();
  // The first retry waits 2 s rather than hammering a failing gateway.
  const before = reads;
  await page.waitForTimeout(1000);
  expect(reads).toBe(before);
  failing = false;
  await expect(quiet).toHaveCount(0, { timeout: 10000 });
  await expect(page.locator('.banner[role="alert"]')).toHaveCount(0);
});
