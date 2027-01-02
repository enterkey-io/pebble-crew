import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { installFixture, emit } from './fixtures';
import { openApp } from './app-driver';

test.use({ serviceWorkers: 'block' });

test('request review fits phones, keeps fields readable and confirms the exact deletion', async ({
  page,
  context,
}, testInfo) => {
  await installFixture(context);
  const profile = 'research-assistant-with-a-long-profile-name';
  let state = 'pending';
  let confirmed = '';
  await context.route('https://hermes.fixture.invalid/v1/rpc', async (route) => {
    const { operation, params } = route.request().postDataJSON();
    if (operation === 'requests.list')
      return route.fulfill({
        json: {
          result: {
            generation: 1,
            next: null,
            restart: false,
            requests: [
              {
                id: 'delete-long-profile',
                actor: 'retired-agent',
                fingerprint: 'delete-exact-profile',
                action: 'agent.delete',
                state,
                spec: {
                  profile,
                  description: 'An existing research assistant with a detailed role to review.',
                  skills: ['research', 'summarize-existing-project-notes-with-checked-sources'],
                  soul: 'Keep this existing personality unchanged until deletion is approved.',
                },
              },
              {
                id: 'completed-role',
                action: 'agent.update',
                state: 'completed',
                spec: {
                  profile: 'mica',
                  role: {
                    title: 'Research assistant',
                    description: 'Verify sources before sharing a result.',
                  },
                },
              },
            ],
          },
        },
      });
    if (operation === 'requests.approve') {
      expect(params.id).toBe('delete-long-profile');
      expect(params.fingerprint).toBe('delete-exact-profile');
      confirmed = params.confirmation;
      state = 'completed';
      return route.fulfill({ json: { result: { state } } });
    }
    return route.fallback();
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const indicator = page.getByRole('button', { name: '1 request to review', exact: true });
  await expect(indicator).toBeVisible();
  // A request needs the owner's input, so it wears the gold attention color
  // (UI standards: gold attention, blue unread).
  const [dot, attention] = await indicator.evaluate((node) => {
    const probe = document.createElement('span');
    probe.style.background = 'var(--attention)';
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [getComputedStyle(node, '::after').backgroundColor, color];
  });
  expect(dot).toBe(attention);

  const phone =
    testInfo.project.name.includes('iphone') || testInfo.project.name.includes('android');
  await indicator.click();
  const card = page.locator('.request-card').first();
  await expect(card.getByRole('heading', { name: 'Delete pebble', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('requests.png'), animations: 'disabled' });
  const panel = page.locator('[aria-label="Conversation"]');
  await card.getByRole('button', { name: 'Read more', exact: true }).click();
  const geometry = await panel.evaluate((element) => ({
    width: element.clientWidth,
    scrollWidth: element.scrollWidth,
    viewport: window.innerWidth,
    cards: [...element.querySelectorAll('.request-card')].map((card) => {
      const rect = card.getBoundingClientRect();
      return { left: rect.left, right: rect.right };
    }),
    fields: [...element.querySelectorAll('.request-fields > div')].map((field) => {
      const label = field.querySelector('dt')!.getBoundingClientRect();
      const value = field.querySelector('dd')!.getBoundingClientRect();
      return {
        labelBottom: label.bottom,
        valueTop: value.top,
        labelRight: label.right,
        valueLeft: value.left,
      };
    }),
  }));
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 1);
  for (const bounds of geometry.cards) {
    expect(bounds.left).toBeGreaterThanOrEqual(12);
    expect(bounds.right).toBeLessThanOrEqual(geometry.viewport - 12);
  }
  for (const field of geometry.fields) {
    if (phone) expect(field.valueTop - field.labelBottom).toBeGreaterThanOrEqual(3);
    else expect(field.valueLeft - field.labelRight).toBeGreaterThanOrEqual(12);
  }
  if (phone) {
    await page.setViewportSize({ width: 320, height: 740 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(1);
    await expect
      .poll(() => panel.evaluate((element) => element.scrollWidth - element.clientWidth))
      .toBeLessThanOrEqual(1);
  }
  const deletion = card.getByRole('button', { name: 'Delete permanently', exact: true });
  await expect(deletion).toBeDisabled();
  await card.getByLabel('Confirm profile name', { exact: true }).fill(profile);
  await expect(deletion).toBeEnabled();
  await deletion.scrollIntoViewIfNeeded();
  const target = await deletion.boundingBox();
  expect(target!.height).toBeGreaterThanOrEqual(phone ? 44 : 36);
  await page.screenshot({
    path: testInfo.outputPath('request-confirmation.png'),
    animations: 'disabled',
  });
  const a11y = await new AxeBuilder({ page })
    .include('.request-card')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(a11y.violations).toEqual([]);
  await deletion.click();
  await expect(card.getByRole('button', { name: 'Delete permanently', exact: true })).toHaveCount(
    0,
  );
  expect(confirmed).toBe(profile);
  await expect(
    page.locator('[data-slot="approval-receipt"]').filter({ hasText: profile }),
  ).toContainText('Approved');
});

test('pending requests use a quiet header icon and respect reduced motion', async ({
  page,
  context,
}, testInfo) => {
  await installFixture(context);
  await context.route('https://hermes.fixture.invalid/v1/rpc', async (route) => {
    if (route.request().postDataJSON().operation !== 'requests.list') return route.fallback();
    return route.fulfill({
      json: {
        result: {
          generation: 1,
          next: null,
          restart: false,
          requests: [
            {
              id: 'pending',
              action: 'agent.attach',
              state: 'pending',
              spec: { profile: 'mica', toolsets: ['browser'] },
            },
          ],
        },
      },
    });
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const indicator = page.getByRole('button', { name: '1 request to review', exact: true });
  await expect(indicator).toBeVisible();
  await expect(indicator).toHaveText('');
  await expect(indicator.locator('svg')).toHaveCount(1);
  await expect
    .poll(() => indicator.evaluate((button) => getComputedStyle(button, '::after').animationName))
    .not.toBe('none');
  await page.screenshot({
    path: testInfo.outputPath('request-indicator.png'),
    animations: 'disabled',
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => indicator.evaluate((button) => getComputedStyle(button, '::after').animationName))
    .toBe('none');
  await indicator.click();
  await expect(page.getByRole('tab', { name: 'Requests', exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Change tools and skills', exact: true }),
  ).toBeVisible();
});

test('new pending approvals remain visible when optional receipt history fails', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await context.route('https://hermes.fixture.invalid/v1/rpc', async (route) => {
    const { operation, params } = route.request().postDataJSON();
    if (operation !== 'requests.list') return route.fallback();
    if (params.view === 'recent')
      return route.fulfill({ status: 503, json: { code: 'RPC_FAILED' } });
    return route.fulfill({
      json: {
        result: {
          generation: 1,
          next: null,
          requests: [
            {
              id: 'pending-without-history',
              actor: 'arlo',
              action: 'agent.attach',
              state: 'pending',
              fingerprint: 'native-request',
              spec: { profile: 'mica', toolsets: ['browser'] },
            },
          ],
        },
      },
    });
  });
  await openApp(page);
  await expect(page.locator('[data-request-id="pending-without-history"]')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Change tools and skills', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Pending requests could not be loaded.', { exact: true }),
  ).toHaveCount(0);
});

test('background request failures keep the composer, draft and focus until discovery recovers', async ({
  page,
  context,
}, testInfo) => {
  await page.clock.install();
  await installFixture(context);
  let failing = false,
    failures = 0,
    receipts = 0;
  await context.route('https://hermes.fixture.invalid/v1/rpc', async (route) => {
    const { operation, params } = route.request().postDataJSON();
    if (operation !== 'requests.list') return route.fallback();
    if (failing) {
      failures++;
      return route.fulfill({ status: 503, json: { code: 'RPC_FAILED' } });
    }
    if (params.view === 'recent') receipts++;
    return route.fallback();
  });
  await openApp(page);
  const field = page.getByLabel('Message', { exact: true });
  await expect(field).toBeEnabled();
  await expect.poll(() => receipts).toBeGreaterThan(0);
  await field.fill('Keep this unsent draft');
  const element = await field.elementHandle();
  failing = true;
  for (let attempt = 1; attempt <= 3; attempt++) {
    await page.clock.fastForward(5500);
    await expect.poll(() => failures).toBe(attempt);
    await expect(field).toBeVisible();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('Keep this unsent draft');
    await expect(page.getByRole('region', { name: 'Waiting for your input' })).toHaveCount(0);
    expect(await field.evaluate((node, previous) => node === previous, element)).toBe(true);
    if (attempt < 3)
      await expect(page.getByRole('status', { name: 'Request updates', exact: true })).toHaveCount(
        0,
      );
  }
  const status = page.getByRole('status', { name: 'Request updates', exact: true });
  await expect(status).toBeVisible();
  const alignment = await status.evaluate((element) => {
    const text = element.querySelector('[data-slot="alert-description"]')!.getBoundingClientRect();
    const button = element.querySelector('button')!.getBoundingClientRect();
    return Math.abs(text.top + text.height / 2 - button.top - button.height / 2);
  });
  expect(alignment).toBeLessThan(1);
  await field.pressSequentially(' and keep typing');
  await expect(field).toHaveValue('Keep this unsent draft and keep typing');
  await page.screenshot({
    path: testInfo.outputPath('request-recovery.png'),
    animations: 'disabled',
  });
  failing = false;
  await status.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(status).toHaveCount(0);
  await expect(field).toHaveValue('Keep this unsent draft and keep typing');
});

test('request changes wait for one active scan and then discover the newest approval', async ({
  page,
  context,
}) => {
  await installFixture(context);
  let hold = false,
    held = false,
    active = 0,
    maximum = 0,
    snapshots = 0;
  let requests: Record<string, unknown>[] = [];
  let release!: () => void;
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  await context.route('https://hermes.fixture.invalid/v1/rpc', async (route) => {
    const { operation, params } = route.request().postDataJSON();
    if (operation === 'workspace.snapshot') snapshots++;
    if (operation !== 'requests.list') return route.fallback();
    const rows = params.view === 'pending' ? structuredClone(requests) : [];
    active++;
    maximum = Math.max(maximum, active);
    try {
      if (hold && !held && params.view === 'pending') {
        held = true;
        await barrier;
      }
      return await route.fulfill({
        json: { result: { generation: 1, next: null, requests: rows } },
      });
    } finally {
      active--;
    }
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  hold = true;
  await emit(page, 'requests.changed');
  await expect.poll(() => held).toBe(true);
  requests = [
    {
      id: 'newest-approval',
      actor: 'arlo',
      action: 'agent.attach',
      state: 'pending',
      fingerprint: 'newest',
      spec: { profile: 'mica', toolsets: ['browser'] },
    },
  ];
  try {
    for (let i = 0; i < 4; i++) {
      const before = snapshots;
      await emit(page, 'requests.changed');
      await expect.poll(() => snapshots).toBeGreaterThan(before);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    }
  } finally {
    release();
  }
  await expect(page.locator('[data-request-id="newest-approval"]')).toBeVisible();
  expect(maximum).toBe(1);
});

test('a proposed pebble whose setup stopped is finished from its card in the chat', async ({
  page,
  context,
}, testInfo) => {
  const fixture = await installFixture(context);
  fixture.setRequests([
    {
      id: 'proposed-pebble',
      actor: 'aurora',
      action: 'agent.create',
      state: 'pending',
      fingerprint: 'exact-proposal',
      spec: { name: 'nova', display_name: 'Nova', role: 'Keeps the notes' },
    },
  ]);
  fixture.failSetup(
    'Hermes has not answered yet and may still be preparing this pebble. Finish setup in a few minutes.',
  );
  await openApp(page);
  await page.getByRole('button', { name: '1 request to review', exact: true }).click();
  const card = page.locator('.request-card').first();
  await card.getByRole('button', { name: 'Approve exact request', exact: true }).click();
  await expect(card.getByText(/may still be preparing this pebble/)).toHaveCount(1);
  const finish = card.getByRole('button', { name: 'Finish setup', exact: true });
  // Asked once: the button the message names arrives with it, not at the next refresh.
  expect(await finish.count()).toBe(1);
  await page.screenshot({
    path: testInfo.outputPath('unfinished-proposal.png'),
    animations: 'disabled',
  });
  await finish.click();
  const dialog = page.getByRole('dialog', { name: 'New pebble', exact: true });
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('Nova');
  expect(await dialog.getByRole('heading', { name: 'Finish setup', exact: true }).count()).toBe(1);
  await dialog.getByRole('button', { name: 'Finish setup', exact: true }).click();
  await expect(page.locator('.chat-title')).toContainText('Nova');
  expect(fixture.state.bots.filter((bot) => bot.profile === 'nova')).toHaveLength(1);
});
