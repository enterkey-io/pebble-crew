import { test, expect } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { installFixture } from './fixtures';
import { connectionFixture, openConnections } from './connections-fixture';
import { openDetailsPage } from './details-driver';
import { enterSelectedChat, openApp, showHome } from './app-driver';
import { openSidebarMenu } from '../sidebar-menu';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

/** Presses land on the control anywhere in the 44 px around its center, not only on its drawing. */
async function expectFingerSized(control: Locator, name: string, { flushLeft = false } = {}) {
  await control.scrollIntoViewIfNeeded();
  const misses = await control.evaluate((node, flushLeft) => {
    const box = node.getBoundingClientRect();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    return [
      [0, 0],
      [0, -21],
      [0, 21],
      // A control flush with its scroller's left edge has nothing there to press.
      ...(flushLeft ? [] : [[-21, 0]]),
      [21, 0],
    ].filter(([dx, dy]) => !node.contains(document.elementFromPoint(x + dx!, y + dy!)));
  }, flushLeft);
  expect(misses, `${name}: offsets that miss it`).toEqual([]);
}

test('small controls take a 44 px touch on every screen that uses them', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'Touch sizing');
  await installFixture(context);
  await connectionFixture(page);
  await openConnections(page);
  await expectFingerSized(page.getByRole('combobox', { name: 'Pebble' }), 'select');
  await page.getByRole('button', { name: 'Add connection', exact: true }).click();
  const search = page.locator('.connections-search');
  expect((await search.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByRole('tab', { name: 'General', exact: true }).click();
  await expectFingerSized(page.getByRole('tab', { name: 'General', exact: true }), 'tab');
  await expectFingerSized(page.getByRole('textbox', { name: 'App title' }), 'field');
  await page.getByRole('button', { name: 'Close Settings', exact: true }).click();

  await showHome(page);
  await page.getByRole('button', { name: 'Search Pebble Crew', exact: true }).click();
  await expectFingerSized(page.getByRole('radio', { name: 'Messages', exact: true }), 'chip');
  await page.keyboard.press('Escape');

  await openSidebarMenu(page, 'Mica');
  await page.getByRole('menuitem', { name: 'Edit pebble', exact: true }).click();
  const tools = page.getByRole('tab', { name: 'Tools & skills', exact: true });
  await expectFingerSized(tools, 'chip tab');
  await tools.click();
  await expectFingerSized(page.getByRole('checkbox', { name: 'Workspace' }), 'checkbox', {
    flushLeft: true,
  });
  await page.getByRole('button', { name: 'Close Edit Mica', exact: true }).click();

  await enterSelectedChat(page);
  await page.getByRole('button', { name: /Show details/ }).click();
  await openDetailsPage(page, 'Routines');
  await expectFingerSized(page.locator('.details-panel').getByRole('switch').first(), 'switch');
});

test('a phone page never scrolls sideways, whatever asks to be shown', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'Phones keep two pages side by side');
  await installFixture(context);
  await openApp(page);
  await showHome(page);
  // The chat waits just past the right edge; focus or scrollIntoView there must not drag home along.
  await page.locator('.pc-mobile-conversation').evaluate((node) => {
    node.scrollIntoView({ inline: 'center' });
  });
  expect((await page.locator('.pc-mobile-navigation').boundingBox())!.x).toBe(0);
});

test('every dialog has the same title size and round Close in line with it', async ({
  page,
  context,
}, info) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const size = info.project.use.isMobile ? 44 : 36;
  const titles = new Set<string>();
  await showHome(page);
  for (const name of ['New pebble', 'New group chat', 'New section']) {
    await page.getByRole('button', { name: 'New', exact: true }).click();
    await page.getByRole('menuitem', { name, exact: true }).click();
    const dialog = page.getByRole('dialog', { name, exact: true });
    const title = dialog.getByRole('heading', { name, exact: true }).last();
    const close = dialog.getByRole('button', { name: /^Close/ });
    await expect(close).toHaveCSS('backdrop-filter', 'blur(20px)');
    await expect
      .poll(async () => {
        const box = (await close.boundingBox())!;
        const text = (await title.boundingBox())!;
        return {
          box: [Math.round(box.width), Math.round(box.height)],
          inLine: Math.abs(box.y + box.height / 2 - (text.y + text.height / 2)) <= 2,
        };
      }, name)
      .toEqual({ box: [size, size], inLine: true });
    titles.add(await title.evaluate((node) => getComputedStyle(node).fontSize));
    await close.click();
    await expect(dialog).toHaveCount(0);
  }
  expect([...titles]).toHaveLength(1);
});

test('a tooltip answers the keyboard or a hover, not focus handed over after a click', async ({
  page,
  context,
}, info) => {
  test.skip(!!info.project.use.isMobile, 'Phones have no tooltips');
  await installFixture(context);
  await openApp(page);
  await page.getByRole('button', { name: /Show details/ }).click();
  await openDetailsPage(page, 'Routines');
  const back = page.getByRole('button', { name: 'Back to details', exact: true });
  await expect(back).toBeFocused();
  await page.waitForTimeout(500);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(back).toBeFocused();
  await expect(page.getByRole('tooltip', { name: 'Back to details' })).toBeVisible();
});
