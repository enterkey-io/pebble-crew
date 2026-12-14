import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

test('the chat header is a centered glass pill the transcript scrolls under', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await page.goto('/');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const pill = page.locator('.pc-chat-identity');
  await expect(pill).toHaveText(/Arlo\s*·?\s*Team lead/);
  await expect(pill).toHaveCSS('backdrop-filter', 'blur(20px)');
  // Fully round: the corner radius is at least half the pill's height.
  const radius = await pill.evaluate((node) =>
    parseFloat(getComputedStyle(node).borderTopLeftRadius),
  );
  expect(radius).toBeGreaterThanOrEqual((await pill.boundingBox())!.height / 2);
  const main = (await page.locator('.pc-main').boundingBox())!;
  const box = (await pill.boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - (main.x + main.width / 2))).toBeLessThan(2);
  // The transcript starts at the top of the chat, under the floating header.
  const log = (await page.getByRole('log').boundingBox())!;
  expect(log.y).toBeLessThanOrEqual(box.y);
  // Messages scrolling under the header fade and blur instead of staying sharp.
  const scrim = await page.locator('.pc-chat-stage').evaluate((node) => {
    const style = getComputedStyle(node, '::before');
    return { blur: style.backdropFilter, mask: style.maskImage, height: parseFloat(style.height) };
  });
  expect(scrim.blur).toBe('blur(12px)');
  expect(scrim.mask).toContain('linear-gradient');
  expect(scrim.height).toBeGreaterThanOrEqual(box.y + box.height);
  await pill.click();
  await expect(pill).toHaveAttribute('aria-expanded', 'true');
});
