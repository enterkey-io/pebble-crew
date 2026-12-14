import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

const routines = Array.from({ length: 12 }, (_, i) => ({
  job_id: `routine-${i + 1}`,
  name: `Routine ${i + 1}`,
  schedule: 'Every day at 9:00 AM',
  enabled: true,
}));

test('a long routine list shows five, then all, and About stays in reach', async ({
  page,
  context,
}) => {
  await installFixture(context, { routines, about: 'Leads the synthetic research team.' });
  await page.goto('/');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: /Show details$/ }).click();
  const panel = page.locator('#pebble-details');
  const rows = panel.locator('[data-routine-id]');
  await expect(rows).toHaveCount(5);
  const more = panel.getByRole('button', { name: 'Show all 12', exact: true });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  const about = panel.getByText('Leads the synthetic research team.');
  await about.scrollIntoViewIfNeeded();
  await expect(about).toBeInViewport();
  await more.click();
  await expect(rows).toHaveCount(12);
  // Everything below the full list is still reachable by scrolling the panel.
  await about.scrollIntoViewIfNeeded();
  await expect(about).toBeInViewport();
  await panel.getByRole('button', { name: 'Show fewer', exact: true }).click();
  await expect(rows).toHaveCount(5);
});
