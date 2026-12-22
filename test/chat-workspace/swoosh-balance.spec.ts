import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp, showHome } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

/**
 * How far the swoosh stands out from its host's own background: the largest channel
 * difference from the host's most common color, on a screenshot of the host with all of
 * its content hidden. 0 is invisible; 255 is black on white.
 */
async function swooshContrast(page: Page, host: Locator) {
  await host.evaluate((node) => {
    for (const child of node.querySelectorAll<HTMLElement>(':scope > *'))
      if (!child.matches('.pc-swoosh, .pc-swoosh-frame')) child.style.visibility = 'hidden';
  });
  const png = await host.screenshot({ animations: 'disabled', scale: 'css' });
  await host.evaluate((node) => {
    for (const child of node.querySelectorAll<HTMLElement>(':scope > *'))
      child.style.visibility = '';
  });
  // Decode on a blank page: the app's content policy refuses data: URLs.
  const scratch = await page.context().newPage();
  const peak = await scratch.evaluate(async (data) => {
    const bitmap = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${data}`)).blob(),
    );
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const pixels = [...context.getImageData(0, 0, bitmap.width, bitmap.height).data];
    const colors: number[][] = [];
    for (let i = 0; i < pixels.length; i += 4) colors.push(pixels.slice(i, i + 3));
    const counts = new Map<string, number>();
    for (const color of colors) counts.set(`${color}`, (counts.get(`${color}`) ?? 0) + 1);
    const [background] = [...counts].sort((a, b) => b[1] - a[1])[0]!;
    const base = background.split(',').map(Number);
    let peak = 0;
    for (const color of colors)
      color.forEach((value, c) => (peak = Math.max(peak, Math.abs(value - base[c]!))));
    return peak;
  }, png.toString('base64'));
  await scratch.close();
  return peak;
}

for (const theme of ['dark', 'light'] as const) {
  test(`the chat swoosh is visible and fainter than the sidebar's in ${theme}`, async ({
    page,
    context,
  }, info) => {
    await context.addInitScript(
      (value) => localStorage.setItem('pebble-crew.appearance', value),
      theme,
    );
    await installFixture(context);
    await openApp(page);
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    const phone = page.viewportSize()!.width < 768;
    const chat = page.locator('.pc-swoosh[data-placement="backdrop"]').locator('..');
    const chatPeak = await swooshContrast(page, chat);
    await showHome(page);
    const rail = page.locator(phone ? '.pc-mobile-navigation' : '.pc-rail');
    const railPeak = await swooshContrast(page, rail);
    info.annotations.push({ type: 'swoosh', description: `rail ${railPeak}, chat ${chatPeak}` });
    // DESIGN.md, Swoosh: the chat's ribbon is a fainter echo of the sidebar's, never gone.
    expect(chatPeak, `rail ${railPeak}, chat ${chatPeak}`).toBeGreaterThanOrEqual(
      Math.round(railPeak * 0.45),
    );
    expect(chatPeak, `rail ${railPeak}, chat ${chatPeak}`).toBeLessThanOrEqual(
      Math.round(railPeak * 0.8),
    );
  });
}
