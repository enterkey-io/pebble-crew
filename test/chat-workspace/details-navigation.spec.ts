import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { backToDetails, detailsPageTitle, openDetailsPage } from './details-driver';
import { openApp } from './app-driver';

test.use({ serviceWorkers: 'block' });

test('details shows an Edit pill and keeps the Library page through reconnect', async ({
  page,
  context,
}, info) => {
  await installFixture(context);
  let connections = 0;
  const fileErrors: number[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/v1/connect')) connections++;
  });
  page.on('response', (response) => {
    if (
      response.url().endsWith('/v1/rpc') &&
      response.request().postDataJSON().operation === 'files.list' &&
      !response.ok()
    )
      fileErrors.push(response.status());
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: /Show details/ }).click();
  const details = page.locator('.details-panel');
  if (page.viewportSize()!.width < 768)
    await expect(details.getByRole('button', { name: 'Close details', exact: true })).toBeFocused();
  const edit = details.getByRole('button', { name: 'Edit Arlo', exact: true });
  await expect(edit).toBeVisible();
  await expect(edit).toHaveText('Edit');
  await openDetailsPage(page, 'Library');
  await expect(details.getByText('Nothing shared here yet.', { exact: true })).toBeVisible();
  const beforeReconnect = connections;
  await page.evaluate(() =>
    (window as unknown as { __expireConnection: () => void }).__expireConnection(),
  );
  await expect.poll(() => connections).toBeGreaterThan(beforeReconnect);
  await expect(page.locator('.connection-status')).toHaveAttribute('data-online', 'true');
  await expect(detailsPageTitle(page, 'Library')).toBeVisible();
  await expect(details.getByText('Nothing shared here yet.', { exact: true })).toBeVisible();
  await expect(details.getByRole('alert')).toHaveCount(0);
  expect(fileErrors).toEqual([]);
  await page.mouse.move(0, 0);
  await page.screenshot({ animations: 'disabled', path: info.outputPath('details-files.png') });
  await backToDetails(page);
  await edit.click();
  const dialog = page.getByRole('dialog', { name: 'Edit pebble', exact: true });
  await expect(dialog.getByRole('heading', { name: 'Edit Arlo', exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('Arlo');
  await dialog.getByRole('button', { name: 'Close Edit Arlo', exact: true }).click();
  await expect(edit).toBeVisible();
  await details.getByRole('button', { name: 'Close details', exact: true }).click();
  // Wider screens fold the dock away; a phone slides its details page off screen.
  if (info.project.use.isMobile) await expect(page.locator('.pc-details-slot')).toBeHidden();
  else
    await expect
      .poll(async () => (await page.locator('.pc-details-slot').boundingBox())?.width ?? 1)
      .toBeLessThan(0.5);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const composer = page.locator('[data-slot="prompt-input"]').last();
  await expect.poll(async () => (await composer.boundingBox())?.height ?? 1000).toBeLessThan(85);
  const field = page.getByLabel('Message', { exact: true });
  await field.fill('Ready');
  const inputBox = await field.boundingBox();
  const sendBox = await page
    .getByRole('button', { name: 'Send message', exact: true })
    .boundingBox();
  expect(
    Math.abs(inputBox!.y + inputBox!.height / 2 - (sendBox!.y + sendBox!.height / 2)),
  ).toBeLessThan(2);
  await page.screenshot({ path: info.outputPath('composer-after-details.png') });
});

test('a failed file load offers retry without claiming the conversation has no files', async ({
  page,
  context,
}) => {
  await installFixture(context);
  let fail = true;
  await page.route('**/v1/rpc', async (route) => {
    if (fail && route.request().postDataJSON().operation === 'files.list')
      await route.fulfill({ status: 503, json: { code: 'REQUEST_FAILED' } });
    else await route.fallback();
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: /Show details/ }).click();
  const details = page.locator('.details-panel');
  await openDetailsPage(page, 'Library');
  await expect(details.getByRole('alert')).toContainText('Uploaded files could not be loaded.');
  await expect(details.getByText('Nothing shared here yet.', { exact: true })).toHaveCount(0);
  fail = false;
  await details.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(details.getByText('Nothing shared here yet.', { exact: true })).toBeVisible();
  await expect(details.getByRole('alert')).toHaveCount(0);
});

test('Library still provides agent media when owner uploads are unavailable', async ({
  page,
  context,
}, info) => {
  await installFixture(context, { attachments: false });
  let fileCalls = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/v1/rpc') && request.postDataJSON().operation === 'files.list')
      fileCalls++;
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: /Show details/ }).click();
  const details = page.locator('.details-panel');
  await openDetailsPage(page, 'Library');
  await expect(details.getByText('Nothing shared here yet.', { exact: true })).toBeVisible();
  expect(fileCalls).toBe(0);
  await page.screenshot({ animations: 'disabled', path: info.outputPath('files-unavailable.png') });
});

test('the details ••• menu copies the handle, opens the Org chart and offers Make Main Pebble', async ({
  page,
  context,
}) => {
  // WebKit has no clipboard permission to grant, so record what the app copies.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copied = text;
        },
      },
    });
  });
  await installFixture(context);
  await page.goto('/#chat=mica');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await expect(page.getByRole('heading', { name: 'Mica', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Show details/ }).click();
  const details = page.locator('.details-panel');
  const more = details.getByRole('button', { name: 'More for Mica', exact: true });
  await more.click();
  const menu = page.getByRole('menu', { name: 'More for Mica', exact: true });
  await expect(menu.getByRole('menuitem')).toHaveText([
    'Make Main Pebble',
    'Copy handle',
    'Open Org chart',
    'Reload messages',
  ]);
  await menu.getByRole('menuitem', { name: 'Copy handle', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-copied', '@mica');
  await more.click();
  await menu.getByRole('menuitem', { name: 'Make Main Pebble', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Edit pebble', exact: true });
  await expect(editor.getByText('Make Main Pebble', { exact: true })).toBeVisible();
  await editor.getByRole('button', { name: 'Close Edit Mica', exact: true }).click();
  await more.click();
  await menu.getByRole('menuitem', { name: 'Open Org chart', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Org chart', exact: true })).toBeVisible();
});

test('keyboard focus follows a person into a details page and back to its row', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: /Show details/ }).click();
  const details = page.locator('.details-panel');
  const row = details.getByRole('button', { name: /^Routines\b/ });
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(detailsPageTitle(page, 'Routines')).toBeVisible();
  const back = details.getByRole('button', { name: 'Back to details', exact: true });
  await expect(back).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(details.getByRole('button', { name: /^Routines\b/ })).toBeFocused();
});

test('on a phone, details are a full-screen page that slides over the chat without squeezing it', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'Wider screens dock details beside the chat');
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const log = page.getByRole('log');
  const width = (await log.boundingBox())!.width;
  const slot = page.locator('.pc-details-slot');
  // Sample the chat width and the page position while it opens.
  const opening = page.evaluate(async () => {
    const samples: { log: number; x: number }[] = [];
    const start = performance.now();
    while (performance.now() - start < 500) {
      await new Promise(requestAnimationFrame);
      samples.push({
        log: document.querySelector('[role=log]')!.getBoundingClientRect().width,
        x: document.querySelector('.pc-details-slot')!.getBoundingClientRect().x,
      });
    }
    return samples;
  });
  await page.getByRole('button', { name: /Show details/ }).click();
  const samples = await opening;
  expect(samples.every((sample) => Math.abs(sample.log - width) < 1)).toBe(true);
  expect(samples.some((sample) => sample.x > 20)).toBe(true);
  await expect.poll(async () => (await slot.boundingBox())!.x).toBe(0);
  // It covers the whole screen, status bar and home indicator zones included.
  const viewport = page.viewportSize()!;
  expect(await slot.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  // Round glass controls: Back on the left, Share and ••• on the right.
  const details = page.locator('.details-panel');
  const back = details.getByRole('button', { name: 'Close details', exact: true });
  await expect(back).toBeFocused();
  for (const control of [
    back,
    details.getByRole('button', { name: 'Share Arlo', exact: true }),
    details.getByRole('button', { name: 'More for Arlo', exact: true }),
  ]) {
    await expect(control).toHaveCSS('backdrop-filter', 'blur(20px)');
    expect((await control.boundingBox())!.height).toBe(44);
  }
  await back.click();
  await expect
    .poll(async () => (await slot.boundingBox())!.x)
    .toBeGreaterThanOrEqual(viewport.width - 1);
  await expect(slot).toBeHidden();
  expect((await log.boundingBox())!.width).toBeCloseTo(width, 0);
});
