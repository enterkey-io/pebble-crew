import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installFixture } from './fixtures';
import { openDetailsPage, backToDetails } from './details-driver';
import { openSidebarMenu } from '../sidebar-menu';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

/** A notched iPhone's status bar (DESIGN.md, Safe areas). Real phones set it from env(). */
const SAFE_TOP = 59;

async function notch(page: Page) {
  await page.evaluate(
    (top) => document.documentElement.style.setProperty('--app-safe-top', `${top}px`),
    SAFE_TOP,
  );
}

/**
 * Every screen is checked the same way: the status band owns the status bar zone (an
 * opaque, full-width strip in the colour of the screen under it, which also keeps iOS
 * from blurring the top), and no control or title starts inside it.
 */
async function expectClearTop(page: Page, screen: string) {
  await page.waitForTimeout(450); // Let page slides and sheets settle.
  const report = await page.evaluate((safeTop) => {
    const band = document.querySelector<HTMLElement>('.pc-status-band');
    const bandBox = band?.getBoundingClientRect();
    const opaque = (color: string) => color !== 'rgba(0, 0, 0, 0)' && !/,\s*0\)$/.test(color);
    const surfaceAt = (x: number, y: number) => {
      for (let node = document.elementFromPoint(x, y); node; node = node.parentElement) {
        const color = getComputedStyle(node).backgroundColor;
        if (opaque(color)) return color;
      }
      return getComputedStyle(document.body).backgroundColor;
    };
    const clipped = (element: Element) => {
      const box = element.getBoundingClientRect();
      let { top, bottom, left, right } = box;
      for (let node = element.parentElement; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (/hidden|clip|auto|scroll/.test(style.overflowX + style.overflowY)) {
          const frame = node.getBoundingClientRect();
          top = Math.max(top, frame.top);
          bottom = Math.min(bottom, frame.bottom);
          left = Math.max(left, frame.left);
          right = Math.min(right, frame.right);
        }
      }
      return { top, bottom, left, right };
    };
    const offenders = [
      ...document.querySelectorAll(
        'button, a[href], input, textarea, select, [role="tab"], [role="button"], h1, h2, h3',
      ),
    ]
      .filter(
        (element) =>
          element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
          !element.closest('[aria-hidden="true"], [inert]'),
      )
      .map((element) => ({ element, box: clipped(element) }))
      .filter(
        ({ box }) =>
          box.bottom - box.top > 1 &&
          box.right - box.left > 1 &&
          box.right > 0 &&
          box.left < innerWidth &&
          box.bottom > 0 &&
          box.top < safeTop - 0.5,
      )
      .map(
        ({ element, box }) =>
          `${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40)}" at ${Math.round(box.top)}`,
      );
    // Who paints the status bar zone: the band, or a sheet or dialog above it.
    let zone = 'band';
    if (band) {
      band.style.pointerEvents = 'auto';
      const top = document.elementFromPoint(1, 4);
      band.style.pointerEvents = '';
      if (top && top !== band) zone = surfaceAt(1, 4);
    }
    return {
      zone,
      band: bandBox
        ? {
            top: bandBox.top,
            height: bandBox.height,
            width: bandBox.width,
            color: getComputedStyle(band!).backgroundColor,
            position: getComputedStyle(band!).position,
          }
        : null,
      // The screen itself, beside any floating controls.
      surface: surfaceAt(1, safeTop + 2),
      offenders,
    };
  }, SAFE_TOP);
  expect(report.band, `${screen}: no status band`).not.toBeNull();
  expect(report.band, screen).toMatchObject({ top: 0, height: SAFE_TOP, position: 'fixed' });
  expect(report.band!.width, screen).toBe(page.viewportSize()!.width);
  if (report.zone === 'band')
    expect(report.band!.color, `${screen}: band matches the screen under it`).toBe(report.surface);
  // A full-screen sheet above the band paints the zone in its own surface.
  else expect(report.zone, `${screen}: sheet paints its own top`).toBe(report.surface);
  expect(report.offenders, `${screen}: controls inside the status bar zone`).toEqual([]);
}

async function home(page: Page) {
  const toggle = page.getByRole('button', { name: 'Toggle navigation', exact: true });
  if (await toggle.isVisible()) await toggle.click();
  await expect(page.getByRole('button', { name: 'Your account', exact: true })).toBeVisible();
}

for (const theme of ['dark', 'light'] as const)
  test(`every phone screen keeps the status bar zone clear in ${theme}`, async ({
    page,
    context,
  }, info) => {
    test.skip(!info.project.use.isMobile, 'Only phones draw under the status bar');
    await context.addInitScript(
      (theme) => localStorage.setItem('pebble-crew.appearance', theme),
      theme,
    );
    await installFixture(context);
    await page.goto('/');
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    await notch(page);

    await home(page);
    await expectClearTop(page, 'home');

    await page.getByRole('button', { name: /^Mica .*Bot Chat$/ }).click();
    await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
    await expectClearTop(page, 'chat');

    await page.getByRole('button', { name: /Show details/ }).click();
    await expectClearTop(page, 'details');
    for (const name of ['Routines', 'Library'] as const) {
      await openDetailsPage(page, name);
      await expectClearTop(page, `details ${name}`);
      await backToDetails(page);
    }
    await page.getByRole('button', { name: 'Close details', exact: true }).click();

    await home(page);
    await page.getByRole('button', { name: 'Search Pebble Crew', exact: true }).click();
    await expectClearTop(page, 'search');
    await page.keyboard.press('Escape');

    await home(page);
    await page.getByRole('button', { name: 'Your account', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Settings', exact: true }).click();
    const settings = page.getByRole('region', { name: 'Settings', exact: true });
    await expect(settings).toBeVisible();
    await expectClearTop(page, 'settings');
    const tabs = settings.getByRole('tab');
    for (let index = 0; index < (await tabs.count()); index++) {
      const tab = tabs.nth(index);
      if (!(await tab.isVisible())) continue;
      const name = (await tab.textContent())?.trim() ?? `tab ${index}`;
      await tab.click();
      await expectClearTop(page, `settings ${name}`);
    }
    await page.getByRole('button', { name: 'Close Settings', exact: true }).click();

    await home(page);
    await page.getByRole('button', { name: 'Your account', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Org chart', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Org chart', exact: true })).toBeVisible();
    await expectClearTop(page, 'org chart');
    await page.keyboard.press('Escape');

    await openSidebarMenu(page, 'Mica');
    await page.getByRole('menuitem', { name: 'Edit pebble', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Edit pebble', exact: true })).toBeVisible();
    await expectClearTop(page, 'edit pebble');
  });
