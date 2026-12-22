import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** Phones have no hover, so message actions open with a long-press instead of the footer row. */
export const touchOnly = (page: Page) => page.evaluate(() => matchMedia('(hover: none)').matches);

/** Holds a still touch on the message's bubble past the long-press delay. */
export async function longPress(page: Page, message: Locator) {
  const bubble = message.locator('[data-slot="bubble"]').first();
  await bubble.scrollIntoViewIfNeeded();
  const box = (await bubble.boundingBox())!;
  const pointer = {
    pointerType: 'touch',
    // Not 1, the mouse's id: a stray mouse move would count as this finger moving.
    pointerId: 71,
    isPrimary: true,
    button: 0,
    clientX: box.x + box.width / 2,
    clientY: box.y + Math.min(box.height / 2, 20),
  };
  await bubble.dispatchEvent('pointerdown', pointer);
  const focus = page.getByRole('dialog', { name: 'Message actions', exact: true });
  await expect(focus).toBeVisible();
  await bubble.dispatchEvent('pointerup', pointer);
  return focus;
}

/** Opens the reactions for a message: the picker on desktop, the focus strip on touch. */
export async function openReactions(page: Page, message: Locator) {
  if (await touchOnly(page)) {
    await longPress(page, message);
    return page.getByRole('menu', { name: 'React to message', exact: true });
  }
  await message.hover();
  await message.getByRole('button', { name: 'React to message', exact: true }).click();
  return page.getByRole('menu', { name: 'React to message', exact: true });
}

/** Opens a message's Copy and Sent menu: ••• on desktop, the focus menu on touch. */
export async function openMessageMenu(page: Page, message: Locator) {
  if (await touchOnly(page)) {
    await longPress(page, message);
    return page.getByRole('menu', { name: 'Message options', exact: true });
  }
  await message.hover();
  await message.getByRole('button', { name: 'More message actions', exact: true }).click();
  return page.getByRole('menu');
}
