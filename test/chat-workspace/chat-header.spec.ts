import { test, expect } from '@playwright/test';
import { emit, installFixture } from './fixtures';
import { openApp } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

test('the chat header is a centered glass pill the transcript scrolls under', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const pill = page.locator('.pc-chat-identity');
  await expect(pill).toHaveText(/Arlo\s*·?\s*Team lead/);
  await expect(pill).toHaveCSS('backdrop-filter', 'blur(20px)');
  // Fully round: the corner radius is at least half the pill's height.
  const radius = await pill.evaluate((node) =>
    parseFloat(getComputedStyle(node).borderTopLeftRadius),
  );
  expect(radius).toBeGreaterThanOrEqual((await pill.boundingBox())!.height / 2);
  const main = (await page.locator('.pc-main').boundingBox())!;
  const box = (await pill.boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - (main.x + main.width / 2))).toBeLessThan(2);
  // The transcript starts at the top of the chat, under the floating header.
  const log = (await page.getByRole('log').boundingBox())!;
  expect(log.y).toBeLessThanOrEqual(box.y);
  // Messages scrolling under the header fade and blur instead of staying sharp.
  const scrim = await page.locator('.pc-chat-stage').evaluate((node) => {
    const style = getComputedStyle(node, '::before');
    return { blur: style.backdropFilter, mask: style.maskImage, height: parseFloat(style.height) };
  });
  expect(scrim.blur).toBe('blur(12px)');
  expect(scrim.mask).toContain('linear-gradient');
  expect(scrim.height).toBeGreaterThanOrEqual(box.y + box.height);
  await pill.click();
  await expect(pill).toHaveAttribute('aria-expanded', 'true');
});

test('a long name and role read as one line that truncates at its end, never the name first', async ({
  page,
  context,
}) => {
  const fixture = await installFixture(context);
  fixture.state.bots[0]!.name = 'Sydney Montgomery';
  fixture.state.bots[0]!.role.title = 'Small Projects Product Manager for the Northern Region';
  for (const bot of fixture.state.bots) bot.unread = false;
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const pill = page.locator('.pc-chat-identity');
  const line = await pill.evaluate((node) => {
    const name = node.querySelector('h1')!;
    const role = node.querySelector<HTMLElement>('[data-slot="item-description"]')!;
    return {
      lines:
        Math.abs(name.getBoundingClientRect().bottom - role.getBoundingClientRect().bottom) < 2,
      truncated: role.scrollWidth > role.clientWidth,
      nameShown: name.scrollWidth <= name.clientWidth,
    };
  });
  expect(line).toEqual({ lines: true, truncated: true, nameShown: true });
});

test('on a phone, Back is a round glass button that counts the other unread chats', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'The chat header has Back only on phones');
  const fixture = await installFixture(context);
  for (const bot of fixture.state.bots) bot.unread = ['mica', 'rowan'].includes(bot.profile);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const back = page.getByRole('button', { name: 'Toggle navigation', exact: true });
  await expect(back).toHaveAttribute('data-unread', '2');
  await expect(back).toHaveAttribute('aria-description', '2 unread chats');
  await expect(back).toHaveCSS('backdrop-filter', 'blur(20px)');
  expect((await back.boundingBox())!.height).toBe(44);
  // The count sits inside the button: it grows into a pill instead of spilling out.
  expect((await back.boundingBox())!.width).toBeGreaterThan(56);
  expect(await back.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  // The open chat never counts itself.
  await back.click();
  await page.getByRole('button', { name: /^Mica .*Bot Chat$/ }).click();
  await expect(page.locator('.pc-chat-identity h1')).toHaveText('Mica');
  await expect(back).toHaveAttribute('data-unread', '1');
});

test("a group's header pill is as tall as a pebble's and shows the whole short name", async ({
  page,
  context,
}, info) => {
  await installFixture(context);
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  const pill = page.locator('.pc-chat-identity');
  const pebble = (await pill.boundingBox())!.height;
  if (info.project.use.isMobile)
    await page.getByRole('button', { name: 'Toggle navigation', exact: true }).click();
  await page
    .getByRole('button', { name: /^Research crew/ })
    .first()
    .click();
  await expect(pill.locator('h1')).toHaveText('Research crew');
  expect((await pill.boundingBox())!.height).toBe(pebble);
  expect(await pill.locator('h1').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(
    true,
  );
});

test('on a phone, a long title stays centered while it truncates, even beside an unread count', async ({
  page,
  context,
}, info) => {
  test.skip(!info.project.use.isMobile, 'The chat header has Back only on phones');
  const fixture = await installFixture(context);
  fixture.state.bots[0]!.name = 'Sydney';
  fixture.state.bots[0]!.role.title = 'Small Projects Product Manager for the Northern Region';
  for (const bot of fixture.state.bots) bot.unread = ['mica', 'rowan'].includes(bot.profile);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await openApp(page);
    await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
    const back = page.getByRole('button', { name: 'Toggle navigation', exact: true });
    await expect(back).toHaveAttribute('data-unread', '2');
    const pill = (await page.locator('.pc-chat-identity').boundingBox())!;
    const backBox = (await back.boundingBox())!;
    expect(Math.abs(pill.x + pill.width / 2 - width / 2)).toBeLessThanOrEqual(1);
    expect(pill.x).toBeGreaterThanOrEqual(backBox.x + backBox.width);
  }
});

test('Call is a round glass button at the right of the header and waits while a reply runs', async ({
  page,
  context,
}, info) => {
  await installFixture(context, { voice: true, messages: [] });
  await openApp(page);
  const header = page.locator('[data-slot="chat-header"]');
  const call = header.getByRole('button', { name: 'Voice chat', exact: true });
  await expect(call).toBeEnabled();
  await expect(
    page.locator('[data-slot="prompt-input"]').getByRole('button', { name: 'Voice chat' }),
  ).toHaveCount(0);
  const [box, pill, bar] = await Promise.all([
    call.boundingBox(),
    header.locator('.pc-chat-identity').boundingBox(),
    header.boundingBox(),
  ]);
  const size = info.project.use.isMobile ? 44 : 36;
  expect(Math.round(box!.width)).toBe(size);
  expect(Math.round(box!.height)).toBe(size);
  expect(box!.x).toBeGreaterThan(pill!.x + pill!.width);
  // Rightmost in the header, inside its padding.
  expect(bar!.x + bar!.width - (box!.x + box!.width)).toBeLessThanOrEqual(24.5);
  expect(await call.evaluate((node) => getComputedStyle(node).borderRadius)).not.toBe('0px');
  await emit(page, 'message.start');
  await expect(call).toBeDisabled();
  await emit(page, 'message.complete', { status: 'done' });
  await expect(call).toBeEnabled();
});
