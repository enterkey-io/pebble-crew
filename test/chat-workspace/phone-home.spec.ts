import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { enterSelectedChat, openApp, phoneHome, showHome } from './app-driver';
import { openSidebarMenu } from '../sidebar-menu';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

test('on a phone the app opens on home, a chat pushes over it and Back returns home', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'Desktop keeps home as a sidebar beside the chat');
  await installFixture(context);
  await page.goto('/');
  const home = phoneHome(page);
  await expect(home).toBeVisible();
  await expect(home.getByRole('button', { name: 'Your account', exact: true })).toBeVisible();
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();

  await home.getByRole('button', { name: /^Mica .*Bot Chat$/ }).click();
  await expect(home).toBeHidden();
  await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
  await page.goBack();
  await expect(home).toBeVisible();

  // Reloading lands on home again, keeping the chat that was open selected underneath.
  await page.reload();
  await expect(home).toBeVisible();
  await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
});

test('on a phone a chat link opens that chat over home', async ({ page, context }, info) => {
  test.skip(!info.project.use.isMobile, 'Desktop keeps home as a sidebar beside the chat');
  await installFixture(context);
  await page.goto('/#chat=arlo');
  await expect(phoneHome(page)).toBeHidden();
  await expect(page.locator('.pc-chat-identity')).toContainText('Arlo');
  await page.goBack();
  await expect(phoneHome(page)).toBeVisible();
});

test('on a phone the chat under home is not marked read until it is shown', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'Desktop shows the chat beside the sidebar');
  const fixture = await installFixture(context);
  const arlo = fixture.state.bots.find((bot) => bot.profile === 'arlo')!;
  arlo.unread = true;
  // The newest restored message, so showing the chat covers the unread cursor.
  arlo.cursor = 1;
  arlo.cursor_type = 'row';
  const reads: unknown[] = [];
  page.on('request', (request) => {
    if (
      request.url().endsWith('/v1/rpc') &&
      request.postDataJSON()?.operation === 'presentation.read'
    )
      reads.push(request.postDataJSON().params);
  });
  await page.goto('/');
  const home = phoneHome(page);
  await expect(home).toBeVisible();
  await expect(page.locator('.pc-chat-identity')).toContainText('Arlo');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  // Give a read acknowledgement time to go out if it was going to.
  await page.waitForTimeout(1000);
  expect(reads).toEqual([]);
  await home.getByRole('button', { name: /^Arlo .*Bot Chat$/ }).click();
  await expect(home).toBeHidden();
  await expect.poll(() => reads.length).toBeGreaterThan(0);
});

test('tapping the open chat while another chat is opening still lands on the open chat', async ({
  page,
  context,
}, info) => {
  test.skip(!!info.project.use.isMobile, 'Two sidebar taps in a row need the desktop sidebar');
  await installFixture(context);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  let holding = false;
  await page.route('**/v1/rpc', async (route) => {
    const body = route.request().postDataJSON();
    if (body.operation === 'bot.open' && body.params.profile === 'mica') {
      holding = true;
      await held;
    }
    await route.fallback();
  });
  try {
    await page.goto('/');
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    await expect(page.locator('.pc-chat-identity')).toContainText('Arlo');
    await page.getByRole('button', { name: /^Mica .*Bot Chat$/ }).click();
    await expect.poll(() => holding).toBe(true);
    await page.getByRole('button', { name: /^Arlo .*Bot Chat$/ }).click();
    release();
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    await page.waitForTimeout(500);
    await expect(page.locator('.pc-chat-identity')).toContainText('Arlo');
    await expect(page.getByLabel('Message', { exact: true })).toHaveAttribute(
      'placeholder',
      'Message Arlo',
    );
  } finally {
    release();
  }
});

test('closing what you opened from home returns to home', async ({ page, context }, info) => {
  test.skip(!info.project.use.isMobile, 'Desktop always shows the sidebar');
  await installFixture(context);
  await openApp(page);
  await showHome(page);
  const home = phoneHome(page);

  // Dialogs float over home.
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New pebble', exact: true }).click();
  await page.getByRole('button', { name: 'Close New pebble', exact: true }).click();
  await expect(home).toBeVisible();
  await openSidebarMenu(page, 'Mica');
  await page.getByRole('menuitem', { name: 'Edit pebble', exact: true }).click();
  await page.getByRole('button', { name: 'Close Edit Mica', exact: true }).click();
  await expect(home).toBeVisible();

  // Settings and the Org chart are pages pushed over it.
  for (const name of ['Settings', 'Org chart']) {
    await page.getByRole('button', { name: 'Your account', exact: true }).click();
    await page.getByRole('menuitem', { name, exact: true }).click();
    await expect(home).toBeHidden();
    await page.getByRole('button', { name: `Close ${name}`, exact: true }).click();
    await expect(home).toBeVisible();
  }

  // From a chat, closing the Org chart returns to that chat.
  await enterSelectedChat(page);
  await page.getByRole('button', { name: /Show details/ }).click();
  await page.getByRole('button', { name: 'More for Arlo', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Open Org chart', exact: true }).click();
  await page.getByRole('button', { name: 'Close Org chart', exact: true }).click();
  await expect(page.locator('.pc-chat-identity h1')).toHaveText('Arlo');
  await expect(home).toBeHidden();
});
