import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp, reloadApp } from './app-driver';

test.use({ serviceWorkers: 'block' });

test('a narrow desktop window folds the sidebar into an avatar rail that keeps every chat reachable', async ({
  page,
  context,
}, info) => {
  test.skip(!!info.project.use.isMobile, 'Desktop sidebar');
  await installFixture(context);
  await page.setViewportSize({ width: 900, height: 800 });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const sidebar = page.getByRole('complementary', { name: 'Pebbles and crews', exact: true });
  await expect(sidebar).toHaveAttribute('data-folded', 'true');
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBe(72);

  // The rail lists the same chats as the full list: pins first, then every row.
  const avatars = sidebar.getByRole('button', { name: /^Open / });
  const railNames = await avatars.evaluateAll((nodes) =>
    nodes.map(
      (node) =>
        node
          .getAttribute('aria-label')!
          .replace(/^Open /, '')
          .split(' · ')[0],
    ),
  );
  const sage = sidebar.getByRole('button', { name: 'Open Sage · Researcher', exact: true });
  await sage.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Sage · Researcher');
  await page.screenshot({ path: info.outputPath('avatar-rail.png'), animations: 'disabled' });
  await sage.click();
  await expect(page.getByLabel('Message', { exact: true })).toHaveAttribute(
    'placeholder',
    'Message Sage',
  );
  await expect(sage).toHaveAttribute('aria-current', 'true');

  await sidebar.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
  await expect(sidebar).not.toHaveAttribute('data-folded');
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeGreaterThanOrEqual(280);
  const pins = await sidebar
    .locator('.pc-pins')
    .getByRole('button', { name: /Bot Chat$/ })
    .count();
  const rows = await sidebar.locator('.pc-row').count();
  expect(railNames).toHaveLength(pins + rows);

  // The owner's choice is remembered on reload, in either direction.
  await reloadApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await expect(sidebar).not.toHaveAttribute('data-folded');
  await sidebar.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
  await expect(sidebar).toHaveAttribute('data-folded', 'true');
  await page.setViewportSize({ width: 1440, height: 900 });
  await reloadApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await expect(sidebar).toHaveAttribute('data-folded', 'true');
});

test('the desktop footer shows the owner, the connection and an Org chart shortcut', async ({
  page,
  context,
}, info) => {
  test.skip(!!info.project.use.isMobile, 'Desktop sidebar');
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const footer = page.locator('.pc-account-footer');
  await expect(footer.getByRole('button', { name: 'Your account', exact: true })).toBeVisible();
  await expect(footer.getByText('Hermes connected', { exact: true })).toBeVisible();
  await footer.getByRole('button', { name: 'Org chart', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Org chart' }).first()).toBeVisible();
});
