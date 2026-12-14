import { openSidebarMenu } from '../sidebar-menu';
import { test, expect } from '@playwright/test';
import { installFixture, emit, history } from './fixtures';
import { openApp } from './app-driver';

test('a reaction arriving during a streamed reply never projects partial native history twice', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await emit(page, 'message.start');
  await emit(page, 'message.delta', { text: 'Still writing this reply.' });
  let historyReads = 0;
  await page.route('**/v1/rpc', async (route) => {
    if (route.request().postDataJSON().operation !== 'chat.history') return route.fallback();
    historyReads++;
    await route.fulfill({
      json: {
        result: {
          messages: [
            ...history,
            {
              row_id: 901,
              role: 'assistant',
              text: 'Still writing this reply.',
              timestamp: new Date().toISOString(),
            },
          ],
        },
      },
    });
  });
  await emit(page, 'message.reaction', {
    row_id: 24,
    reactions: [{ emoji: '👍', author: 'agent' }],
  });
  await expect(
    page.locator('[data-message-id="24"]').getByRole('button', { name: '👍 · Arlo' }),
  ).toBeVisible();
  expect(historyReads).toBe(0);
  await expect(
    page.locator('[data-slot="message-response"]').filter({ hasText: 'Still writing this reply.' }),
  ).toHaveCount(1);
  await emit(page, 'message.complete', {
    status: 'done',
    persisted_turn: { final_assistant_row_id: 901 },
  });
  await expect(page.locator('[data-message-id="901"]')).toBeVisible();
  await expect(
    page.locator('[data-slot="message-response"]').filter({ hasText: 'Still writing this reply.' }),
  ).toHaveCount(1);
});

test('native activity describes the work and a reply keeps its bubble and footer when committed', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await emit(page, 'message.start');
  const activity = page.locator('.pc-activity');
  await expect(activity).toHaveText('Thinking');
  for (const [name, label] of [
    ['read_file', 'Reading project files'],
    ['write_file', 'Updating project files'],
    ['web_search', 'Searching the web'],
    ['terminal', 'Running a command'],
    ['message_agent', 'Coordinating with another pebble'],
  ]) {
    await emit(page, 'tool.start', { name });
    await expect(activity).toHaveText(label!);
  }
  await emit(page, 'status.update', { kind: 'compacting', text: 'Compressing context' });
  await expect(activity).toHaveText('Summarizing earlier messages');
  const reply = 'Your research is ready.';
  await emit(page, 'message.delta', { text: reply });
  await expect(activity).toHaveCount(0);
  const streaming = page.locator('[data-message-phase="live"]');
  await expect(
    streaming.getByRole('button', { name: 'More message actions', exact: true }),
  ).toBeVisible();
  await expect(streaming.locator('.caret')).toHaveCount(0);
  const bubble = (await streaming.locator('[data-slot="message-response"]').elementHandle())!;
  const before = (await bubble.boundingBox())!;
  const rowHeight = (await streaming.boundingBox())!.height;
  const final = {
    row_id: 901,
    role: 'assistant',
    text: reply,
    timestamp: new Date().toISOString(),
  };
  await page.route('**/v1/rpc', async (route) => {
    if (route.request().postDataJSON().operation === 'chat.history')
      await route.fulfill({ json: { result: { messages: [...history, final] } } });
    else await route.fallback();
  });
  await emit(page, 'message.complete', {
    status: 'done',
    text: reply,
    persisted_turn: { final_assistant_row_id: 901 },
  });
  const committed = page.locator('[data-message-id="901"]');
  await expect(
    committed.getByRole('button', { name: 'More message actions', exact: true }),
  ).toBeVisible();
  expect(await bubble.evaluate((node) => node.isConnected)).toBe(true);
  expect(
    (await committed.locator('[data-slot="message-response"]').boundingBox())!.height,
  ).toBeCloseTo(before.height, 0);
  expect((await committed.boundingBox())!.height).toBeCloseTo(rowHeight, 0);
  await expect(page.locator('[data-message-phase="live"]')).toHaveCount(0);
  await expect(activity).toHaveCount(0);
  await page.screenshot({ animations: 'disabled', path: 'test-results/reply-completed.png' });
});

test('an empty move submenu offers creation without a disabled placeholder', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await openSidebarMenu(page, 'Mica');
  await page.getByRole('menuitem', { name: 'Move to section', exact: true }).hover();
  await expect(page.getByRole('menuitem', { name: 'New section', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'None', exact: true })).toHaveCount(0);
});
