import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installFixture } from './fixtures';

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
  await page.goto('/');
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
  await expect(page.getByRole('group', { name: 'More results' })).toContainText('Arlo · message');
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
  await page.goto('/');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await openSearch(page);
  await page.locator('[data-slot="command-input"]').fill('launch plan');
  await expect(page.getByRole('option', { name: /Arlo · message/ })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Pebbles' })).toHaveCount(0);
});
