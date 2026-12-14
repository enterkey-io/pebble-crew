import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installFixture } from '../chat-workspace/fixtures';
import { openApp } from '../chat-workspace/app-driver';

test.use({ serviceWorkers: 'block' });

async function openNewGroup(page: Page, onList = false) {
  if (!onList) await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New group chat', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New group chat', exact: true });
  await expect(dialog).toBeVisible();
  // Measure the settled sheet, not its opening slide.
  await dialog.evaluate((node) => Promise.all(node.getAnimations().map((a) => a.finished)));
  return dialog;
}

test('a phone sheet drags down by its grabber to dismiss and springs back from a short drag', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Playwright exposes touch sequences through CDP.');
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const client = await context.newCDPSession(page);
  const drag = async (
    x: number,
    from: number,
    to: number,
    pause = 16,
    end: 'touchEnd' | 'touchCancel' = 'touchEnd',
  ) => {
    const point = (y: number) => [{ x, y, id: 1 }];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) });
    for (let step = 1; step <= 8; step++) {
      await page.waitForTimeout(pause);
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: point(from + ((to - from) * step) / 8),
      });
    }
    await client.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] });
  };
  let dialog = await openNewGroup(page);
  const grabber = dialog.locator('[data-slot="dialog-grabber"]');
  await expect(grabber).toBeVisible();
  let box = (await grabber.boundingBox())!;
  const sheet = (await dialog.boundingBox())!;
  // A short, slow drag springs back and keeps the sheet open.
  await drag(box.x + box.width / 2, box.y + 10, box.y + 40, 60);
  await expect(dialog).toBeVisible();
  await expect.poll(async () => (await dialog.boundingBox())!.y).toBeCloseTo(sheet.y, 0);
  // An interrupted drag springs back even from past half.
  await drag(box.x + box.width / 2, box.y + 10, box.y + 10 + sheet.height * 0.7, 16, 'touchCancel');
  await expect(dialog).toBeVisible();
  await expect.poll(async () => (await dialog.boundingBox())!.y).toBeCloseTo(sheet.y, 0);
  // Past half the sheet, it closes.
  await drag(box.x + box.width / 2, box.y + 10, box.y + 10 + sheet.height * 0.7);
  await expect(dialog).toHaveCount(0);
  // Content below the grabber keeps its own touches.
  dialog = await openNewGroup(page, true);
  box = (await dialog.getByLabel('Name', { exact: true }).boundingBox())!;
  await drag(box.x + 10, box.y + 5, box.y + 300);
  await expect(dialog).toBeVisible();
});
