import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from '../chat-workspace/app-driver';
import { installFixture } from '../chat-workspace/fixtures';

test.use({ serviceWorkers: 'block' });
// Only the browser's own touch input selects text and clicks on release; synthetic events do neither.
test.skip(({ browserName }) => browserName !== 'chromium', 'Real touch input needs CDP');

async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  return {
    down: (at: { x: number; y: number }) => send('touchStart', at),
    move: (at: { x: number; y: number }) => send('touchMove', at),
    up: () => send('touchEnd'),
  };
}

test('a held message gives, pops its menu, and the finger does nothing else', async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    // Page swipes only run in the installed app.
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  await installFixture(context);
  await openApp(page);
  const message = page.locator('[data-message-id="27"]');
  const bubble = message.locator('[data-slot="bubble"]').first();
  const focus = page.getByRole('dialog', { name: 'Message actions', exact: true });
  const box = (await bubble.boundingBox())!;
  const at = { x: box.x + 40, y: box.y + box.height / 2 };
  const touch = await finger(page);

  // The bubble answers the finger while the hold is still building.
  await bubble.evaluate((node: HTMLElement) => {
    new MutationObserver((_, observer) => {
      if (!node.hasAttribute('data-pressing')) return;
      observer.disconnect();
      const record = () => {
        if (document.querySelector('.pc-lift')) return;
        node.dataset.gave = String(node.getBoundingClientRect().width / node.offsetWidth);
        requestAnimationFrame(record);
      };
      record();
    }).observe(node, { attributes: true, attributeFilter: ['data-pressing'] });
  });
  await touch.down(at);
  await expect(focus).toBeVisible();
  expect(Number(await bubble.getAttribute('data-gave'))).toBeLessThan(0.99);

  // The lifted copy is as wide as the bubble at rest, so its text wraps the same way.
  expect(
    await focus
      .locator('.pc-lift-copy [data-slot="bubble"]')
      .evaluate((node: HTMLElement) => node.offsetWidth),
  ).toBe(await bubble.evaluate((node: HTMLElement) => node.offsetWidth));

  // Nothing under or beside the finger can be selected.
  const selectable = await page
    .locator('.pc-lift, .pc-lift *, [data-message-id="27"], [data-message-id="27"] *')
    .evaluateAll(
      (nodes) => nodes.filter((node) => getComputedStyle(node).userSelect !== 'none').length,
    );
  expect(selectable).toBe(0);

  // Lifting the finger is not a click on whatever opened under it.
  const settled = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  await touch.up();
  await settled();
  await expect(focus).toBeVisible();
  expect(await page.evaluate(() => String(getSelection()))).toBe('');

  // The next tap is an ordinary one.
  await page.getByTestId('message-focus-backdrop').tap({ position: { x: 5, y: 5 } });
  await expect(focus).toHaveCount(0);
  await expect(bubble).toHaveCSS('opacity', '1');

  // Moving a held finger does not swipe to home.
  await touch.down(at);
  await expect(focus).toBeVisible();
  for (const step of [40, 90, 150]) await touch.move({ x: at.x + step, y: at.y });
  await settled();
  await expect(page.locator('[data-swiping]')).toHaveCount(0);
  await touch.up();
  await expect(focus).toBeVisible();
});

test('a held pen that sends no touch events also leaves the menu open, then lets go', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  const bubble = page.locator('[data-message-id="27"] [data-slot="bubble"]').first();
  const focus = page.getByRole('dialog', { name: 'Message actions', exact: true });
  const box = (await bubble.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const pen = (type: 'mousePressed' | 'mouseReleased') =>
    cdp.send('Input.dispatchMouseEvent', {
      type,
      x: box.x + 40,
      y: box.y + box.height / 2,
      button: 'left',
      clickCount: 1,
      pointerType: 'pen',
    });
  const selectionBlocked = () =>
    page.evaluate(
      () => !document.body.dispatchEvent(new Event('selectstart', { cancelable: true })),
    );
  await pen('mousePressed');
  await expect(focus).toBeVisible();
  expect(await selectionBlocked()).toBe(true);
  await pen('mouseReleased');
  await expect.poll(selectionBlocked).toBe(false);
  await expect(focus).toBeVisible();
  await page.getByTestId('message-focus-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(focus).toHaveCount(0);
});
