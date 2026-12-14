import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { longPress, touchOnly } from './message-focus-driver';
import { openApp } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

test('long-press or right-click lifts a message with reactions above and actions below', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  const field = page.getByLabel('Message', { exact: true });
  await expect(field).toBeEnabled();
  const agent = page.locator('[data-message-id="27"]');
  const touch = await touchOnly(page);
  const footer = agent.locator('[data-slot="message-footer"]');
  if (touch) {
    // No always-visible action row on touch; it stays reachable for screen readers.
    expect((await footer.boundingBox())!.height).toBeLessThanOrEqual(1);
    await expect(footer.getByRole('button', { name: 'Reply', exact: true })).toBeAttached();
  }

  const open = async () => {
    if (touch) return longPress(page, agent);
    await agent.locator('[data-slot="bubble"]').first().click({ button: 'right' });
    const focus = page.getByRole('dialog', { name: 'Message actions', exact: true });
    await expect(focus).toBeVisible();
    return focus;
  };

  let focus = await open();
  const strip = focus.getByRole('menu', { name: 'React to message', exact: true });
  const menu = focus.getByRole('menu', { name: 'Message options', exact: true });
  await expect(strip.getByRole('menuitem')).toHaveCount(8);
  await expect(focus).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(strip.getByRole('menuitem').first()).toBeFocused();
  expect(
    await menu.getByRole('menuitem').evaluateAll((nodes) => nodes.map((n) => n.textContent)),
  ).toEqual(['Reply', 'Copy', expect.stringMatching(/^Sent /)]);
  await expect(menu.getByRole('menuitem', { name: /^Sent / })).toBeDisabled();

  // The lifted copy sits over the real bubble, the strip above it and the menu below it.
  const bubble = (await agent.locator('[data-slot="bubble"]').first().boundingBox())!;
  const copy = focus.locator('.pc-lift-copy');
  await copy.evaluate((node) => Promise.all(node.getAnimations().map((a) => a.finished)));
  const lifted = (await copy.boundingBox())!;
  expect(Math.abs(lifted.x - bubble.x)).toBeLessThan(2); // lifts from its own edge
  expect((await strip.boundingBox())!.y + 56).toBeLessThanOrEqual(lifted.y + 2);
  expect((await menu.boundingBox())!.y).toBeGreaterThanOrEqual(lifted.y + lifted.height - 2);
  await expect(copy).toHaveAttribute('aria-hidden', 'true');

  // Tab wraps inside the view instead of reaching the app behind it.
  await page.keyboard.press('Shift+Tab');
  await expect(menu.getByRole('menuitem', { name: 'Copy', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(strip.getByRole('menuitem').first()).toBeFocused();

  // Escape and the dimmed backdrop both close it.
  await page.keyboard.press('Escape');
  await expect(focus).toHaveCount(0);
  focus = await open();
  await page.getByTestId('message-focus-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(focus).toHaveCount(0);

  // A reaction lands on the message and closes the view.
  focus = await open();
  await focus.getByRole('menuitem', { name: 'React with thumbs up', exact: true }).click();
  await expect(focus).toHaveCount(0);
  await expect(agent.getByRole('button', { name: '👍 · You', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Reply puts the quote chip in the composer.
  focus = await open();
  await focus.getByRole('menuitem', { name: 'Reply', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Replying to' })).toContainText(
    'Research update The draft is ready.',
  );
});
