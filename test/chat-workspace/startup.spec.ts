import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { enterSelectedChat, phoneHome, reloadApp } from './app-driver';

test.use({ serviceWorkers: 'block' });

test('reload restores the selected pebble behind the startup indicator and rejects a replaced identity', async ({
  page,
  context,
}) => {
  const fixture = await installFixture(context);
  await page.goto('/');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  // A phone opens on home, so the list is already showing.
  await page.getByRole('button', { name: /^Mica .*Bot Chat$/ }).click();
  await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
  await expect(page.getByLabel('Message', { exact: true })).toHaveAttribute(
    'placeholder',
    'Message Mica',
  );
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/v1/rpc', async (route) => {
    const body = route.request().postDataJSON();
    if (body.operation === 'bot.open' && body.params.profile === 'mica') await held;
    await route.fallback();
  });
  try {
    await page.reload();
    await expect(page.getByRole('progressbar', { name: 'Opening Pebble Crew' })).toBeVisible();
    await expect(page.locator('.pc-chat-identity')).toHaveCount(0);
    release();
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
    fixture.replace('mica');
    await page.reload();
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    await expect(page.locator('.pc-chat-identity')).toContainText('Arlo');
  } finally {
    release();
  }
});

test('reload restores a selected room and waits for its history', async ({ page, context }) => {
  await installFixture(context);
  await page.goto('/');
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  // A phone opens on home, so the list is already showing.
  await page.getByRole('button', { name: 'Research crew', exact: false }).click();
  await expect(page.getByRole('log')).toContainText('I have the notes ready.');
  await reloadApp(page);
  await expect(page.getByRole('log')).toContainText('I have the notes ready.');
  await expect(page.locator('.pc-chat-identity')).toContainText('Research crew');
  await expect(page.getByRole('progressbar', { name: 'Opening Pebble Crew' })).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`startup shows the flat brand pebble hopping eagerly over the swoosh in ${theme}`, async ({
    page,
    context,
  }, info) => {
    const fixture = await installFixture(context);
    fixture.state.bots[0]!.appearance = { kind: 'photo', shape: 'cairn', color: 'lagoon' };
    await context.addInitScript(
      (theme) => localStorage.setItem('pebble-crew.appearance', theme),
      theme,
    );
    await context.addInitScript(() => {
      const screens: string[] = [];
      Object.assign(window, { __startupScreens: screens });
      new MutationObserver(() => {
        for (const heading of document.querySelectorAll('h1, h2'))
          if (['Connecting…', 'Choose a conversation', 'Chats'].includes(heading.textContent ?? ''))
            screens.push(heading.textContent!);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    let releaseAuth!: () => void;
    let releaseConnect!: () => void;
    let releaseOpen!: () => void;
    let connectionRequested!: () => void;
    let photosRequested = 0;
    const auth = new Promise<void>((resolve) => (releaseAuth = resolve));
    const connect = new Promise<void>((resolve) => (releaseConnect = resolve));
    const open = new Promise<void>((resolve) => (releaseOpen = resolve));
    const requested = new Promise<void>((resolve) => (connectionRequested = resolve));
    await page.route('**/api/instance/status', async (route) => {
      await auth;
      await route.fallback();
    });
    await page.route('**/v1/connect', async (route) => {
      connectionRequested();
      await connect;
      await route.fallback();
    });
    await page.route('**/v1/rpc', async (route) => {
      const operation = route.request().postDataJSON().operation;
      if (operation === 'bots.appearance.get') photosRequested++;
      if (operation === 'bot.open') await open;
      await route.fallback();
    });
    try {
      await page.goto('/');
      const progress = page.getByRole('progressbar', { name: 'Opening Pebble Crew' });
      const track = progress;
      const avatar = page.locator('.startup-pebble .agent-avatar');
      const body = avatar.locator('[data-avatar-part="body"]');
      await expect(progress).toBeVisible();
      await expect(page.getByRole('heading')).toHaveCount(0);
      // The brand pebble shows from the first frame; it is not the Main Pebble.
      await expect(avatar).toHaveClass(/avatar-pebble/);
      await expect(page.locator('.startup-progress .loading-track')).toHaveCount(0);
      await expect(page.locator('.startup-screen.pc-entry > .pc-swoosh')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      const first = await track.boundingBox();
      if (!first) throw new Error('Missing startup indicator');
      releaseAuth();
      await requested;
      await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toHaveCount(0);
      releaseConnect();
      await expect(avatar).toHaveClass(/avatar-pebble/);
      await expect(avatar.locator('svg')).toHaveAttribute('data-mood', 'eager');
      await expect(page.locator('.startup-pebble')).toHaveCSS('opacity', '1');
      await expect(page.locator('.startup-pebble')).toHaveCSS(
        'animation-name',
        'startup-pebble-enter',
      );
      // Flat: foreground ink with eyes in the background color (white on black, black on white).
      const ink = await page.evaluate(() => {
        const probe = (name: string) => {
          const node = document.createElement('span');
          node.style.color = `var(${name})`;
          document.body.append(node);
          const value = getComputedStyle(node).color;
          node.remove();
          return value;
        };
        return { foreground: probe('--foreground'), background: probe('--background') };
      });
      await expect(body.locator(':scope > path')).toHaveCSS('fill', ink.foreground);
      await expect(body.locator('[data-avatar-part="face"]')).toHaveCSS('fill', ink.background);
      await expect(page.locator('.startup-screen')).toHaveCSS('background-color', ink.background);
      await expect(avatar.locator('[aria-label="Main Pebble"]')).toHaveCount(0);
      await expect(page.getByRole('progressbar')).toHaveCount(1);
      await expect(page.getByLabel('Message', { exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toHaveCount(0);
      expect(photosRequested).toBe(0);
      const [line, face] = await Promise.all([track.boundingBox(), avatar.boundingBox()]);
      if (!line || !face) throw new Error('Missing startup avatar or indicator');
      expect(Math.abs(line.x - first.x)).toBeLessThan(1);
      expect(Math.abs(line.y - first.y)).toBeLessThan(1);
      expect(line.width).toBe(first.width);
      expect(face.y).toBeGreaterThanOrEqual(line.y);
      expect(face.y + face.height).toBeLessThanOrEqual(line.y + line.height);
      expect(Math.abs(face.x + face.width / 2 - line.x - line.width / 2)).toBeLessThan(1);
      const pose = await body.getAttribute('transform');
      await expect.poll(() => body.getAttribute('transform')).not.toBe(pose);
      await page.screenshot({ path: info.outputPath('startup-progress.png'), scale: 'css' });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const reduced = await body.evaluate(async (node) => {
        const poses: (string | null)[] = [];
        for (let i = 0; i < 18; i++) {
          await new Promise(requestAnimationFrame);
          if (i >= 6) poses.push(node.getAttribute('transform'));
        }
        return new Set(poses).size;
      });
      expect(reduced).toBe(1);
      releaseOpen();
      await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
      await expect(page.locator('.pc-chat-identity')).toContainText('Arlo');
      const transient = await page.evaluate(
        () => (window as unknown as { __startupScreens: string[] }).__startupScreens,
      );
      expect(transient).toEqual([]);
      await expect(progress).toHaveCount(0);
      await expect(avatar).toHaveCount(0);
      await expect(page.locator('.agent-avatar.avatar-shape svg').first()).toHaveAttribute(
        'data-mood',
        'resting',
      );
      await page.screenshot({ path: info.outputPath('startup-restored.png') });
      await expect(page.locator('.pinned-tile [aria-label="Main Pebble"]')).toBeVisible();
    } finally {
      releaseAuth();
      releaseConnect();
      releaseOpen();
    }
  });
}

test('API-only connections still reach their real conversation picker', async ({
  page,
  context,
  isMobile,
}) => {
  await installFixture(context);
  await page.route('**/v1/connect', async (route) => {
    await route.fulfill({
      json: { protocol: 'hermes-bot-web.v1', connection: 'c'.repeat(43), capabilities: {} },
    });
  });
  await page.route('**/v1/rpc', async (route) => {
    const operation = route.request().postDataJSON().operation;
    if (operation === 'bots.list')
      await route.fulfill({
        json: { result: { bots: [{ profile: 'arlo', name: 'Arlo', canonical: true }] } },
      });
    else if (operation === 'rooms.list') await route.fulfill({ json: { result: { rooms: [] } } });
    else await route.fallback();
  });
  await page.goto('/');
  // A phone's picker is home itself; the welcome pane sits beside it on wider screens.
  if (isMobile) await expect(phoneHome(page)).toBeVisible();
  else await expect(page.getByRole('heading', { name: 'Choose a conversation' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
});

for (const failure of ['uninitialized-chat', 'denied'] as const) {
  test(`an unavailable default (${failure}) leaves other pebbles accessible`, async ({
    page,
    context,
    isMobile,
  }) => {
    const fixture = await installFixture(context);
    if (failure === 'uninitialized-chat')
      fixture.state.bots.find((bot) => bot.profile === 'arlo')!.canonical = false;
    else
      await page.route('**/v1/rpc', async (route) => {
        const request = route.request().postDataJSON();
        if (request.operation === 'bot.open' && request.params.profile === 'arlo')
          await route.fulfill({ status: 400, json: { code: 'INVALID_PARAMETERS' } });
        else await route.fallback();
      });
    await page.goto('/');
    // A phone opens on home, which already offers the other pebbles.
    if (isMobile) await expect(phoneHome(page)).toBeVisible();
    else await expect(page.getByRole('heading', { name: 'Choose a conversation' })).toBeVisible();
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await page.getByRole('button', { name: /Mica .* Bot Chat/ }).click();
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    await expect(page.locator('.pc-chat-identity')).toContainText('Mica');
  });
}

test('a restored transcript observes later content growth and follows it', async ({
  page,
  context,
}) => {
  await installFixture(context);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  let waiting = false;
  await page.route('**/v1/rpc', async (route) => {
    if (route.request().postDataJSON().operation === 'bot.open') {
      waiting = true;
      await held;
    }
    await route.fallback();
  });
  try {
    await page.goto('/');
    await expect.poll(() => waiting).toBe(true);
    await expect(page.getByLabel('Message', { exact: true })).toHaveCount(0);
    release();
    await enterSelectedChat(page);
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    await expect
      .poll(() =>
        page
          .getByRole('log')
          .evaluate((pane) => pane.scrollHeight - pane.clientHeight - pane.scrollTop),
      )
      .toBeLessThan(2);
    await page.locator('.pc-messages').evaluate((content) => {
      const resized = document.createElement('div');
      resized.style.height = '800px';
      content.append(resized);
    });
    await expect
      .poll(() =>
        page
          .getByRole('log')
          .evaluate((pane) => pane.scrollHeight - pane.clientHeight - pane.scrollTop),
      )
      .toBeLessThan(2);
  } finally {
    release();
  }
});

for (const installed of [true, false])
  test(`a light app ${installed ? 'launched from the Home Screen starts on the dark launch frame, then fades into light' : 'in a browser tab starts light'}`, async ({
    page,
    context,
  }) => {
    await installFixture(context);
    await context.addInitScript((installed) => {
      localStorage.setItem('pebble-crew.appearance', 'light');
      if (installed) Object.defineProperty(navigator, 'standalone', { value: true });
      // Read the first painted frame, before the page's own code can change it.
      const frames: { background: string; launch: string | undefined }[] = [];
      Object.assign(window, { __launchFrames: frames });
      const read = () =>
        frames.push({
          background: getComputedStyle(document.body).backgroundColor,
          launch: document.documentElement.dataset.launch,
        });
      document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(read), {
        once: true,
      });
    }, installed);
    await page.goto('/');
    const frames = () =>
      page.evaluate(
        () =>
          (window as unknown as { __launchFrames: { background: string; launch?: string }[] })
            .__launchFrames,
      );
    await expect.poll(async () => (await frames()).length).toBe(1);
    const [first] = await frames();
    if (installed) expect(first).toEqual({ background: 'rgb(0, 0, 0)', launch: 'dark' });
    else expect(first).toEqual({ background: 'rgb(251, 251, 252)', launch: undefined });
    // Either way the app settles in the chosen light theme.
    await expect(page.locator('html')).not.toHaveAttribute('data-launch');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe('rgb(251, 251, 252)');
  });
