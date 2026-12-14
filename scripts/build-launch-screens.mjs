// Draws the iPhone launch images: the loading screen's first frame (DESIGN.md, Loading
// screen) for every screen in apps/web/launch-screens.json, light and dark. Run after
// `npm run build` whenever the loading screen, swoosh or background tokens change.
import { spawn } from 'node:child_process';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import launch from '../apps/web/launch-screens.json' with { type: 'json' };
import { launchImage, schemes } from './launch-screens-plugin.ts';

const port = '8099';
const server = spawn(process.execPath, ['scripts/serve-verified-web.mjs'], {
  env: { ...process.env, BOT_WEB_STATIC_PORT: port, BOT_WEB_STATIC_DIRECTORY: 'apps/web/dist' },
  stdio: 'inherit',
});
const browser = await chromium.launch(
  process.env.BOT_WEB_TEST_CHROMIUM ? { executablePath: process.env.BOT_WEB_TEST_CHROMIUM } : {},
);
try {
  for (let tries = 0; ; tries++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break;
    } catch {
      if (tries > 50) throw new Error('The web build did not start');
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  const folder = 'apps/web/public/icons/launch';
  await mkdir(folder, { recursive: true });
  for (const file of await readdir(folder)) await rm(`${folder}/${file}`);
  for (const screen of launch.screens)
    for (const scheme of schemes) {
      const page = await browser.newPage({
        viewport: { width: screen.width, height: screen.height },
        deviceScaleFactor: screen.ratio,
        colorScheme: scheme,
        isMobile: true,
        hasTouch: true,
      });
      // Sign-in never answers, so the app stays on its loading screen.
      await page.route('**/api/**', () => undefined);
      await page.goto(`http://127.0.0.1:${port}/`);
      await page.getByRole('progressbar', { name: 'Opening Pebble Crew' }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      // The first frame: every animation at its start, as the app first paints it.
      await page.evaluate(() =>
        document.getAnimations().forEach((animation) => {
          animation.pause();
          animation.currentTime = 0;
        }),
      );
      await page.screenshot({ path: `apps/web/public${launchImage(screen, scheme)}` });
      await page.close();
    }
} finally {
  await browser.close();
  server.kill();
}
