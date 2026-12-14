import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp } from './app-driver';

test.use({ serviceWorkers: 'block' });

const research = {
  organization: {
    revision: 0,
    sections: [
      { id: 'pebbles', name: 'Pebbles', collapsed: false, items: [] },
      {
        id: 'research',
        name: 'Research',
        collapsed: false,
        items: Array.from({ length: 10 }, (_, i) => ({
          kind: 'pebble' as const,
          id: `identity-${i + 2}`,
          placementId: `section-row-${i}`,
          shortcut: false,
        })),
      },
    ],
  },
};

test('a section heading stays still as closing finishes and rapid toggles remain usable', async ({
  page,
  context,
}, info) => {
  await installFixture(context, research);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  if (info.project.use.isMobile) {
    await page.getByRole('button', { name: 'Toggle navigation', exact: true }).click();
    await expect(page.locator('.pc-mobile-navigation')).toHaveCSS(
      'transform',
      'matrix(1, 0, 0, 1, 0, 0)',
    );
  }
  const toggle = page
    .getByRole('region', { name: 'Research', exact: true })
    .getByRole('button', { name: /^Research/ });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const samples = toggle.evaluate(async (button) => {
    const name = button.querySelector('span')!;
    const frames: { y: number; height: number }[] = [];
    const start = performance.now();
    while (performance.now() - start < 750) {
      const rect = name.getBoundingClientRect();
      frames.push({ y: rect.y, height: rect.height });
      await new Promise(requestAnimationFrame);
    }
    return frames;
  });
  await toggle.click();
  const frames = await samples;
  expect(Math.max(...frames.map((f) => f.y)) - Math.min(...frames.map((f) => f.y))).toBeLessThan(1);
  expect(
    Math.max(...frames.map((f) => f.height)) - Math.min(...frames.map((f) => f.height)),
  ).toBeLessThan(0.5);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const bounds = (await toggle.boundingBox())!;
  for (let i = 0; i < 3; i++) {
    if (info.project.use.isMobile)
      await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    else await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.waitForTimeout(60);
  }
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('img', { name: 'Hermes connected', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Rowan .*Bot Chat$/ }).click();
  const input = page.getByLabel('Message', { exact: true });
  await expect(input).toHaveAttribute('placeholder', 'Message Rowan');
  await input.fill('The sidebar is still responsive');
  await expect(input).toHaveValue('The sidebar is still responsive');
});

const twoSections = {
  organization: {
    revision: 0,
    sections: [
      ...research.organization.sections,
      {
        id: 'operations',
        name: 'Operations',
        collapsed: false,
        items: [
          { kind: 'pebble' as const, id: 'identity-12', placementId: 'ops-row', shortcut: false },
        ],
      },
    ],
  },
};

test('closing a section fades its rows in place while the sections below glide up', async ({
  page,
  context,
}, info) => {
  await installFixture(context, twoSections);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  if (info.project.use.isMobile)
    await page.getByRole('button', { name: 'Toggle navigation', exact: true }).click();
  const region = page.getByRole('region', { name: 'Research', exact: true });
  const toggle = region.getByRole('button', { name: /^Research/ });
  await expect(toggle).toBeVisible();
  await expect(page.getByRole('region', { name: 'Operations', exact: true })).toBeVisible();
  const samples = region.evaluate(async (section) => {
    const next = document.querySelector<HTMLElement>(
      '[aria-label="Operations"] .pc-section-header',
    )!;
    const frames: { t: number; next: number; opacity: number; height: number }[] = [];
    const start = performance.now();
    let clicked = -1;
    document.addEventListener('click', () => (clicked = performance.now() - start), {
      once: true,
      capture: true,
    });
    while (performance.now() - start < 900) {
      const items = section.querySelector<HTMLElement>('.pc-section-items');
      frames.push({
        t: performance.now() - start,
        next: next.getBoundingClientRect().top,
        opacity: items ? Number(getComputedStyle(items).opacity) : 0,
        height: items?.getBoundingClientRect().height ?? -1,
      });
      await new Promise(requestAnimationFrame);
    }
    return { frames, clicked };
  });
  await toggle.click();
  const { frames, clicked } = await samples;
  const from = frames[0]!.next,
    to = frames.at(-1)!.next;
  expect(from - to).toBeGreaterThan(100);
  // No curtain: the closing rows keep their size and only fade.
  const present = frames.filter((f) => f.height >= 0).map((f) => f.height);
  expect(Math.max(...present) - Math.min(...present)).toBeLessThan(0.5);
  // The sections below glide through several frames instead of jumping.
  const moving = frames.filter((f) => f.next < from - 1 && f.next > to + 1);
  expect(moving.length).toBeGreaterThanOrEqual(3);
  // The rows are gone before the section below has covered most of the way.
  const faded = frames.find((f) => f.opacity < 0.05)!;
  expect(faded).toBeDefined();
  expect(faded.next).toBeGreaterThan(to + (from - to) * 0.2);
  // It answers the tap at once, and the fold settles quickly.
  const began = frames.find((f) => f.next < from - 0.5)!.t;
  expect(began - clicked).toBeLessThan(100);
  expect(frames.find((f) => Math.abs(f.next - to) < 1)!.t - began).toBeLessThan(450);
});
