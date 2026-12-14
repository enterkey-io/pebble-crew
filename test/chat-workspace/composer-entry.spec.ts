import { test, expect } from '@playwright/test';
import { installFixture, emit } from './fixtures';
import { openApp } from './app-driver';

test.use({ serviceWorkers: 'block' });
for (const theme of ['dark', 'light']) {
  test(`empty composer folds its action away, typing grows the same circle into Send, and calls start from the header in ${theme}`, async ({
    page,
    context,
  }, info) => {
    await installFixture(context, { voice: true, messages: [] });
    await context.route('**/v1/rpc', async (route) => {
      const { operation } = route.request().postDataJSON();
      if (operation === 'voice.status')
        return route.fulfill({
          json: {
            result: {
              supported: true,
              configured: true,
              voice: 'marin',
              voices: ['marin'],
              setup_complete: false,
              key_confirmed: false,
            },
          },
        });
      if (operation === 'secrets.pending')
        return route.fulfill({ json: { result: { requests: [] } } });
      return route.fallback();
    });
    await page.addInitScript(
      (theme) => localStorage.setItem('pebble-crew.appearance', theme),
      theme,
    );
    await openApp(page);
    const field = page.getByLabel('Message', { exact: true });
    await expect(field).toBeEnabled();
    await field.blur();
    const frame = page.locator('[data-slot="prompt-input"]');
    await expect(frame).toHaveCSS('border-top-width', '0px');
    const edge = await frame.evaluate((node) => getComputedStyle(node).boxShadow);
    await expect(frame).toHaveCSS(
      'box-shadow',
      theme === 'dark'
        ? 'rgb(38, 37, 44) 0px 0px 0px 1px inset'
        : 'rgb(230, 229, 234) 0px 0px 0px 1px inset',
    );
    // Calls start from the chat header now, like the reference (DESIGN.md, Chat header).
    const voice = page
      .locator('[data-slot="chat-header"]')
      .getByRole('button', { name: 'Voice chat', exact: true });
    await expect(voice).toBeEnabled();
    const folded = page.locator('[data-slot="prompt-input"] [data-action]');
    await expect(folded).toHaveAttribute('data-idle', 'true');
    await expect(folded).toHaveAttribute('aria-hidden', 'true');
    await expect(folded).toBeDisabled();
    await expect.poll(async () => (await folded.boundingBox())?.width ?? 0).toBeLessThan(1);
    await expect(frame.getByRole('button', { name: /Voice chat|Send message/ })).toHaveCount(0);
    const action = await folded.elementHandle();
    const plus = page.getByRole('button', { name: 'Add attachment', exact: true });
    const readGeometry = async (primary: typeof plus) => {
      const [bar, attachment, action] = await Promise.all([
        frame.boundingBox(),
        plus.boundingBox(),
        primary.boundingBox(),
      ]);
      const center = (box: { y: number; height: number }) => box.y + box.height / 2;
      return { bar: bar!, attachment: center(attachment!), action: center(action!) };
    };
    const singleLine = await readGeometry(plus);
    const expectFixedControls = async (primary: typeof plus) => {
      const current = await readGeometry(primary);
      const bottom = ({ y, height }: typeof singleLine.bar) => y + height;
      const oneLineCenter = singleLine.bar.y + singleLine.bar.height / 2;
      expect(
        Math.abs(current.attachment - oneLineCenter),
        'Attachment moved vertically',
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(current.action - oneLineCenter),
        'Primary action moved vertically',
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(bottom(current.bar) - bottom(singleLine.bar)),
        'Bar bottom moved',
      ).toBeLessThanOrEqual(0.5);
    };
    const style = await plus.evaluate((node) => {
      const style = getComputedStyle(node),
        box = node.getBoundingClientRect();
      return {
        radius: parseFloat(style.borderRadius),
        width: box.width,
        height: box.height,
        background: style.backgroundColor,
      };
    });
    expect(style.radius).toBeGreaterThanOrEqual(style.width / 2);
    expect(style.width).toBe(style.height);
    expect(style.background).not.toBe('rgba(0, 0, 0, 0)');
    await page.screenshot({
      path: info.outputPath(`composer-voice-${theme}.png`),
      animations: 'disabled',
    });
    await expectFixedControls(plus);
    await frame.screenshot({
      path: info.outputPath(`composer-one-line-${theme}.png`),
      animations: 'disabled',
    });
    await field.fill('Send this message');
    await expect(frame).toHaveCSS('box-shadow', edge);
    const send = page.getByRole('button', { name: 'Send message', exact: true });
    await expect(send).toBeEnabled();
    expect(await send.evaluate((node, before) => node === before, action)).toBe(true);
    await expect(send).not.toHaveAttribute('data-idle');
    await expect
      .poll(async () => {
        const box = (await send.boundingBox())!;
        return Math.round(box.width) === Math.round(box.height) && box.width >= 36;
      })
      .toBe(true);
    await expect(voice).toBeVisible();
    await expect(send.locator('[data-glyph="send"]')).toHaveCSS('opacity', '1');
    await page.screenshot({
      path: info.outputPath(`composer-send-${theme}.png`),
      animations: 'disabled',
    });
    await expectFixedControls(send);
    await field.fill('Send this message\nwith a second line\nand a third.');
    await expect
      .poll(async () => (await frame.boundingBox())!.height)
      .toBeGreaterThan(singleLine.bar.height + 4);
    await frame.screenshot({
      path: info.outputPath(`composer-multiline-${theme}.png`),
      animations: 'disabled',
    });
    await expectFixedControls(send);
    await field.fill('A long draft that wraps in the composer. '.repeat(40).trim());
    await expect
      .poll(async () => (await frame.boundingBox())!.height)
      .toBeGreaterThan(singleLine.bar.height * 2);
    await expectFixedControls(send);
    await field.fill('   ');
    await field.blur();
    await expect(folded).toHaveAttribute('data-idle', 'true');
    await expectFixedControls(plus);
    await voice.click();
    await expect(page.getByRole('dialog', { name: /Edit/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Use saved key', exact: true })).toBeVisible();
  });
}

test('working composer has one action: Stop outside the field, Send when focused or drafted', async ({
  page,
  context,
}) => {
  await installFixture(context);
  await openApp(page);
  const field = page.getByLabel('Message', { exact: true });
  await expect(field).toBeEnabled();
  await field.blur();
  await emit(page, 'message.start');
  const action = page.locator('[data-action]');
  await expect(action).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeEnabled();
  await field.focus();
  await expect(page.getByRole('button', { name: 'Send message', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
  await field.fill('Redirect the agent');
  await expect(page.getByRole('button', { name: 'Send message', exact: true })).toBeEnabled();
  await expect(action).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
  await field.blur();
  await expect(page.getByRole('button', { name: 'Send message', exact: true })).toBeEnabled();
  await field.fill('');
  await field.blur();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeEnabled();
});
