import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** The pages that pebble details pushes from its grouped rows (DESIGN.md, Pebble details). */
export type DetailsPage = 'Library' | 'Routines' | 'Computer';

export const detailsPanel = (page: Page) => page.locator('.details-panel');

/** The page title of the pushed details page, which replaces the old tab selection. */
export const detailsPageTitle = (page: Page, name: DetailsPage) =>
  detailsPanel(page).getByRole('heading', { name, exact: true, level: 2 });

/** Taps the grouped row (whose name may carry a value, such as "Routines 2 on"). */
export async function openDetailsPage(page: Page, name: DetailsPage) {
  await detailsPanel(page)
    .getByRole('button', { name: new RegExp(`^${name}\\b`) })
    .click();
  await expect(detailsPageTitle(page, name)).toBeVisible();
}

export async function backToDetails(page: Page) {
  await detailsPanel(page).getByRole('button', { name: 'Back to details', exact: true }).click();
}

/** Reloads the open chat's messages through the details ••• menu, which closes details. */
export async function reloadMessages(page: Page) {
  await page.getByRole('button', { name: /Show details/ }).click();
  await detailsPanel(page)
    .getByRole('button', { name: /^More for / })
    .click();
  await page.getByRole('menuitem', { name: 'Reload messages', exact: true }).click();
  await expect(page.getByRole('button', { name: /Show details/ })).toBeVisible();
}
