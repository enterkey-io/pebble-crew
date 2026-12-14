import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

/** Phones reach search from the navigation page; desktop has it in the sidebar. */
async function openSearch(page: Page) {
  const toggle = page.getByRole('button', { name: 'Toggle navigation', exact: true });
  if (await toggle.isVisible()) await toggle.press('Enter');
  await page.getByRole('button', { name: 'Search Pebble Crew', exact: true }).click();
}

test('search shows matching pebbles instantly above content, and Enter opens the top pebble', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await openSearch(page);
  const input = page.locator('[data-slot="command-input"]');
  await input.fill('ro');
  // Pebbles are matched on the device, before the server search returns.
  const early = await page.evaluate(() => ({
    pebbles: [...document.querySelectorAll('[cmdk-group]')]
      .find((group) => group.querySelector('[cmdk-group-heading]')?.textContent === 'Pebbles')
      ?.querySelectorAll('[cmdk-item]').length,
    searching: !!document.querySelector('.search-status[role="status"]'),
  }));
  expect(early).toEqual({ pebbles: 1, searching: true });
  const pebbles = page.getByRole('group', { name: 'Pebbles' }).getByRole('option');
  await expect(pebbles).toHaveText([/Rowan/]);
  await expect(page.getByRole('group', { name: 'Messages' })).toContainText('Arlo · message');
  // The role title matches too: Lumen, Rowan and Sol work in Operations.
  await input.fill('oper');
  await expect(pebbles).toHaveText([/Lumen/, /Rowan/, /Sol/]);
  await input.fill('ro');
  await expect(pebbles.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(page.locator('.chat-title')).toContainText('Rowan');
});

test('without a pebble match, search shows content results only', async ({ page, context }) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await openSearch(page);
  await page.locator('[data-slot="command-input"]').fill('launch plan');
  await expect(page.getByRole('option', { name: /Arlo · message/ })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Pebbles' })).toHaveCount(0);
});

test('an empty search lists pebbles and group chats, and chips narrow results to one kind', async ({
  page,
  context,
}, info) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await openSearch(page);
  const pebbles = page.getByRole('group', { name: 'Pebbles' }).getByRole('option');
  await expect(pebbles.first()).toBeVisible();
  expect(await pebbles.count()).toBeGreaterThan(3);
  await page.screenshot({ path: info.outputPath('search-empty.png'), animations: 'disabled' });
  const phone = page.viewportSize()!.width < 768;
  if (!phone) {
    // ⌘1–9 open the first nine pebbles listed.
    await expect(pebbles.nth(1).locator('[data-slot="command-shortcut"]')).toHaveText('⌘2');
    const second = (await pebbles.nth(1).locator('strong').textContent())!;
    await page.keyboard.press('Control+2');
    await expect(page.locator('[data-slot="command-input"]')).toHaveCount(0);
    await expect(page.getByLabel('Message', { exact: true })).toHaveAttribute(
      'placeholder',
      `Message ${second}`,
    );
    await openSearch(page);
  }
  await page.locator('[data-slot="command-input"]').fill('ro');
  await expect(page.getByRole('group', { name: 'Messages' })).toBeVisible();
  await page.getByRole('radio', { name: 'Messages', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Pebbles' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Messages' })).toBeVisible();
  await page.getByRole('radio', { name: 'Pebbles', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Messages' })).toHaveCount(0);
  await expect(pebbles).toHaveText([/Rowan/]);
});

test('on a phone, search is a full sheet with the field above the home indicator', async ({
  page,
  context,
}, info) => {
  test.skip(page.viewportSize()!.width >= 768, 'Phone sheet');
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await openSearch(page);
  const sheet = page.locator('.pc-search');
  const viewport = page.viewportSize()!;
  await expect.poll(async () => (await sheet.boundingBox())!.width).toBe(viewport.width);
  const field = (await page.locator('.pc-search-field').boundingBox())!;
  const chips = (await page.locator('.pc-search-filters').boundingBox())!;
  expect(chips.y).toBeLessThan(field.y);
  expect(viewport.height - (field.y + field.height)).toBeLessThan(60);
  await page.screenshot({ path: info.outputPath('search-sheet.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Close search', exact: true }).click();
  await expect(sheet).toHaveCount(0);
});
