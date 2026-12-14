import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** Home, the chat list. It is the phone's root page; desktop keeps it as a sidebar. */
export const phoneHome = (page: Page) =>
  page.getByRole('region', { name: 'navigation', exact: true });

/**
 * Opens the app the way a test that starts in a chat expects. On a phone the app lands on
 * home (DESIGN.md, Layouts), so this then pushes the chat the app selected; on desktop the
 * chat is already beside the sidebar.
 */
export async function openApp(page: Page, url = '/') {
  await page.goto(url);
  await enterSelectedChat(page);
}

/** Reloads, then returns to the selected chat as {@link openApp} does. */
export async function reloadApp(page: Page) {
  await page.reload();
  await enterSelectedChat(page);
}

/**
 * On a phone showing home, taps the row of the chat the app has selected. Pages that never
 * reach home (sign-in, a failed start) are left as they are.
 */
export async function enterSelectedChat(page: Page) {
  if (page.viewportSize()!.width >= 768) return;
  const home = phoneHome(page);
  const title = page.locator('.pc-chat-identity h1').first();
  try {
    await expect(home).toBeVisible({ timeout: 8000 });
    await expect(title).not.toBeEmpty({ timeout: 8000 });
  } catch {
    return;
  }
  const name = (await title.textContent())!.trim();
  const pattern = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  await home.getByRole('button', { name: pattern }).first().click();
  await expect(home).toBeHidden();
  await settledChatPage(page);
}

/** Waits until the pushed chat page has finished sliding in, so its layout is final. */
export async function settledChatPage(page: Page) {
  if (page.viewportSize()!.width >= 768) return;
  await expect
    .poll(() =>
      page
        .locator('.pc-mobile-conversation')
        .evaluate(
          (node) => node.getAnimations().length === 0 && node.getBoundingClientRect().x === 0,
        ),
    )
    .toBe(true);
}

/** On a phone, goes Back to home unless it is already showing. Desktop always shows it. */
export async function showHome(page: Page) {
  if (page.viewportSize()!.width >= 768) return;
  const home = phoneHome(page);
  if (!(await home.isVisible()))
    await page.getByRole('button', { name: 'Toggle navigation', exact: true }).click();
  await expect(home).toBeVisible();
  await expect
    .poll(() =>
      home.evaluate(
        (node) => node.getAnimations().length === 0 && node.getBoundingClientRect().x === 0,
      ),
    )
    .toBe(true);
}
