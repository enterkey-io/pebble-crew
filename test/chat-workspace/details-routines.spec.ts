import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { backToDetails, openDetailsPage } from './details-driver';
import { openApp } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

const routines = Array.from({ length: 12 }, (_, i) => ({
  job_id: `routine-${i + 1}`,
  name: `Routine ${i + 1}`,
  schedule: 'Every day at 9:00 AM',
  enabled: true,
}));

test('About sits on the details page and a long routine list shows five, then all', async ({
  page,
  context,
}) => {
  await installFixture(context, { routines, about: 'Leads the synthetic research team.' });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: /Show details$/ }).click();
  const panel = page.locator('#pebble-details');
  const about = panel.getByText('Leads the synthetic research team.');
  await about.scrollIntoViewIfNeeded();
  await expect(about).toBeInViewport();
  await expect(panel.getByRole('button', { name: /^Routines\b/ })).toContainText('12 on');
  await openDetailsPage(page, 'Routines');
  const rows = panel.locator('[data-routine-id]');
  await expect(rows).toHaveCount(5);
  const more = panel.getByRole('button', { name: 'Show all 12', exact: true });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(rows).toHaveCount(12);
  await panel.getByRole('button', { name: 'Show fewer', exact: true }).click();
  await expect(rows).toHaveCount(5);
  await backToDetails(page);
  await expect(about).toBeVisible();
});
