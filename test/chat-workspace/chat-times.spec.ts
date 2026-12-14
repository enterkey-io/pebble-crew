import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

const noon = new Date();
noon.setHours(12, 0, 0, 0);
const at = (minutes: number) => Math.floor(noon.getTime() / 1000) + minutes * 60;
const message = (row_id: number, minutes: number, role = 'assistant') => ({
  row_id,
  role,
  timestamp: at(minutes),
  text: `Message ${row_id}`,
});

test('chat times show at the day’s first message and after an hour of quiet only', async ({
  page,
  context,
}) => {
  await installFixture(context, {
    messages: [
      message(1, -24 * 60),
      message(2, -24 * 60 + 5, 'user'),
      message(3, 0),
      message(4, 20, 'user'),
      message(5, 59),
      message(6, 120),
      message(7, 125, 'user'),
    ],
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const times = page.locator('.pc-chat-time');
  await expect(times).toHaveCount(3);
  await expect(times.nth(0)).toHaveText(/^Yesterday 12:00/);
  await expect(times.nth(1)).toHaveText(/^Today 12:00/);
  await expect(times.nth(2)).toHaveText(/^Today 2:00/);
  // Each label sits directly above the message it dates.
  for (const [index, id] of [
    [0, '1'],
    [1, '3'],
    [2, '6'],
  ] as const)
    await expect(page.locator(`[data-message-id="${id}"] .pc-chat-time`)).toHaveText(
      await times.nth(index).innerText(),
    );
});
