import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installFixture } from '/home/claude/pebble-crew/test/chat-workspace/fixtures';
const OUT = process.env.SHOT_DIR || '/tmp/shots';
const TAG = process.env.SHOT_TAG || 'now';
test.use({ serviceWorkers: 'block', viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
async function safe(page: Page) {
  await page.evaluate(() => { const s = document.documentElement.style; s.setProperty('--app-safe-top', '59px'); s.setProperty('--app-safe-bottom', '34px'); });
}
for (const mode of ['dark', 'light'] as const)
  test(`call ${mode}`, async ({ page, context }) => {
    await page.addInitScript((m) => { localStorage.setItem('pebble-crew.appearance', m); }, mode);
    await page.emulateMedia({ colorScheme: mode });
    await installFixture(context, { voice: true });
    await page.goto('/#chat=mica');
    const field = page.getByLabel('Message', { exact: true });
    await expect(field).toBeEnabled();
    await safe(page);
    await field.blur();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/${TAG}-${mode}-empty.png` });
    await field.fill('Can you check the deploy?');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${TAG}-${mode}-typing.png` });
  });
