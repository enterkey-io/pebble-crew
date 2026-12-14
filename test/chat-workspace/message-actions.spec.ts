import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp } from './app-driver';

test('hover actions reply with a quote in the composer and keep Copy and the time in •••', async ({
  page,
  context,
}) => {
  await installFixture(context);
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/v1/rpc') && request.postDataJSON().operation === 'chat.send')
      sent.push(request.postDataJSON().params.text);
  });
  await openApp(page);
  const field = page.getByLabel('Message', { exact: true });
  await expect(field).toBeEnabled();
  const agent = page.locator('[data-message-id="27"]');
  const footer = agent.locator('[data-slot="message-footer"]');
  await page.mouse.move(5, 5);
  await expect(footer).toHaveCSS('opacity', '0');
  await agent.hover();
  await expect(footer).toHaveCSS('opacity', '1');
  expect(
    await footer
      .getByRole('button')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
  ).toEqual(['React to message', 'Reply', 'More message actions']);

  await footer.getByRole('button', { name: 'More message actions', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Copy', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /^Sent / })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await agent.hover();
  await footer.getByRole('button', { name: 'Reply', exact: true }).click();
  const quote = page.getByRole('group', { name: 'Replying to' });
  await expect(quote).toContainText('Research update The draft is ready.');
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('placeholder', 'Reply…');
  await page.keyboard.press('Escape');
  await expect(quote).toHaveCount(0);

  await agent.hover();
  await footer.getByRole('button', { name: 'Reply', exact: true }).click();
  await field.fill('Sounds good');
  await page.keyboard.press('Enter');
  await expect(quote).toHaveCount(0);
  await expect
    .poll(() => sent.at(-1))
    .toMatch(/^> Research update The draft is ready\..*\n\nSounds good$/);
});
