import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp } from './app-driver';
test.use({ serviceWorkers: 'block' });

/** The picker's position relative to the composer, measured in one frame. */
const anchoring = (page: Page) =>
  page.getByRole('dialog').evaluate((panel) => {
    const composer = panel.closest('.composer-wrap')?.querySelector('[data-slot="prompt-input"]');
    if (!composer) throw new Error('The model picker is not part of the composer');
    const popup = panel.getBoundingClientRect(),
      input = composer.getBoundingClientRect();
    return {
      left: popup.left - input.left,
      width: popup.width - input.width,
      gap: input.top - popup.bottom,
      top: popup.top,
    };
  });

for (const theme of ['dark', 'light']) {
  test(`the model picker opens above the composer and searches every model in ${theme}`, async ({
    page,
    context,
  }, info) => {
    await installFixture(context);
    await page.addInitScript(
      (value) => localStorage.setItem('pebble-crew.appearance', value),
      theme,
    );
    const selections: unknown[] = [];
    await context.route('**/v1/rpc', async (route) => {
      const { operation, params } = route.request().postDataJSON();
      if (operation === 'chat.model.select') {
        selections.push(params);
        return route.fulfill({ json: { result: { value: params.model } } });
      }
      if (operation !== 'chat.model.options') return route.fallback();
      await route.fulfill({
        json: {
          result: {
            model: 'current-synthetic-model',
            provider: 'openai',
            providers: [
              {
                id: 'openai',
                name: 'OpenAI',
                models: [
                  'current-synthetic-model',
                  ...Array.from({ length: 24 }, (_, i) => `synthetic-model-${i + 1}`),
                ],
              },
              { id: 'anthropic', name: 'Anthropic', models: ['synthetic-claude-model'] },
            ],
          },
        },
      });
    });
    await openApp(page);
    const field = page.getByLabel('Message', { exact: true });
    await expect(field).toBeEnabled();
    const message = page.locator('[data-message-id]').last();
    const before = (await message.boundingBox())!;
    await field.fill('/models');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Choose a model', exact: true });
    await expect(dialog).toBeVisible();
    const input = dialog.getByPlaceholder('Search models');
    if (info.project.use.isMobile) await expect(dialog).toBeFocused();
    else await expect(input).toBeFocused();
    // It belongs to the chat: the composer's width, just above it, over the messages.
    const opened = await anchoring(page);
    expect(Math.abs(opened.left)).toBeLessThan(1);
    expect(Math.abs(opened.width)).toBeLessThan(1);
    expect(opened.gap).toBeCloseTo(8, 0);
    expect(Math.abs((await message.boundingBox())!.y - before.y)).toBeLessThan(1);
    await expect(dialog).toContainText('Current: current-synthetic-model');
    const current = dialog.locator('#' + (await dialog.getAttribute('aria-describedby')));
    expect(await current.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    await page.screenshot({
      path: info.outputPath(`model-providers-${theme}.png`),
      animations: 'disabled',
    });

    // The first level searches models across providers, not just provider names.
    await input.fill('claude');
    await expect(dialog.getByRole('option')).toHaveText(['synthetic-claude-model']);
    await input.fill('model 24');
    await expect(dialog.getByRole('option')).toHaveText(['synthetic-model-24']);
    await input.fill('synthetic model');
    await expect(dialog.getByRole('option', { name: '17 more in OpenAI' })).toBeVisible();
    expect((await anchoring(page)).top).toBeCloseTo(opened.top, 0);
    await page.screenshot({
      path: info.outputPath(`model-search-${theme}.png`),
      animations: 'disabled',
    });
    await dialog.getByRole('option', { name: '17 more in OpenAI' }).click();
    const models = page.getByRole('dialog', { name: 'OpenAI', exact: true });
    await expect(models.getByPlaceholder('Search OpenAI')).toHaveValue('synthetic model');
    await expect(models.getByRole('option')).toHaveCount(25);
    await models.getByRole('button', { name: 'Providers', exact: true }).click();
    await expect(dialog.getByRole('option', { name: 'OpenAI' })).toBeVisible();
    await dialog.getByPlaceholder('Search models').fill('claude');
    await dialog.getByRole('option', { name: 'synthetic-claude-model' }).click();
    await expect(dialog).toBeHidden();
    expect(selections).toEqual([
      {
        session_id: 'session-arlo',
        provider: 'anthropic',
        model: 'synthetic-claude-model',
        confirm: false,
      },
    ]);
    // The switch is one line in the conversation, not a card pinned under it.
    const receipt = page.getByRole('log').getByRole('region', { name: '/model result' });
    await expect(receipt).toHaveText(/^Switched to synthetic-claude-model\./);
    expect(await receipt.locator('[data-slot="trace-line"]').count()).toBe(1);
    await page.screenshot({
      path: info.outputPath(`model-receipt-${theme}.png`),
      animations: 'disabled',
    });

    await field.fill('/model');
    await field.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await field.fill('/model');
    await field.press('Enter');
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(field).toBeEnabled();
  });
}
