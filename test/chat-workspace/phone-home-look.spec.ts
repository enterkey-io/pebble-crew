import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp, phoneHome } from './app-driver';
import { detailsPanel } from './details-driver';

test.use({ serviceWorkers: 'block' });

// Gaps found against Elliott's iOS reference and the draft-2 mockups (DESIGN.md, Layouts).
for (const theme of ['dark', 'light'] as const)
  test(`phone home pins are big faces and pale pebbles keep an edge in ${theme}`, async ({
    page,
    context,
  }, info) => {
    test.skip(!info.project.use.isMobile, 'Home is a page of its own only on phones');
    await installFixture(context);
    await page.addInitScript(
      (value) => localStorage.setItem('pebble-crew.appearance', value),
      theme,
    );
    await page.goto('/');
    const home = phoneHome(page);
    await expect(home).toBeVisible();
    const pin = home.locator('.pc-pin .agent-avatar').first();
    // About a third of the screen like the reference, not a row-sized face.
    await expect.poll(async () => (await pin.boundingBox())!.width).toBeGreaterThanOrEqual(88);
    const edge = await home
      .locator('.agent-avatar svg.avatar .avatar-silhouette')
      .first()
      .evaluate((node) => getComputedStyle(node).stroke);
    // Light pages outline every drawn pebble, so a Snow pebble stays visible on white.
    if (theme === 'light') expect(edge).not.toBe('none');
    else expect(edge).toBe('none');
    await page.screenshot({ path: info.outputPath(`home-${theme}.png`), animations: 'disabled' });
  });

test('a grouped row value gives way before its title, like iOS', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'The phone width is what squeezes the row');
  const fixture = await installFixture(context);
  fixture.state.bots.find((bot) => bot.profile === 'mica')!.manager = 'arlo';
  await page.setViewportSize({ width: 360, height: 780 });
  await openApp(page, '/#chat=mica');
  await page.locator('.pc-chat-identity').click();
  const title = detailsPanel(page).locator('.pc-group-title', { hasText: 'Role & reporting' });
  await expect(title).toBeVisible();
  expect(await title.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});
