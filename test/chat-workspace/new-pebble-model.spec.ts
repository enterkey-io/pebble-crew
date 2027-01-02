import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installFixture } from './fixtures';
import { openApp, showHome } from './app-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

const primary = {
  source: 'default',
  provider: 'openai-codex',
  model: 'fixture-model',
  fingerprint: 'synthetic-model-grant',
};

async function openCreate(page: Page) {
  await openApp(page);
  await showHome(page);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New pebble', exact: true }).click();
  await page.getByRole('button', { name: 'Create new pebble', exact: true }).click();
  return page.getByRole('dialog', { name: 'New pebble', exact: true });
}

const refusals = [
  {
    code: 'NATIVE_UPGRADE_REQUIRED',
    message:
      'This Hermes version can’t share a Codex login with a new pebble. To create one, choose an API key or custom provider for your primary model in Hermes.',
  },
  { code: 'AUTH_MISSING', message: 'Set up the selected provider’s API key in Hermes first.' },
];

for (const reason of refusals) {
  test(`New pebble says beside Create why it is off: ${reason.code}`, async ({
    page,
    context,
  }, info) => {
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await installFixture(context, {
      modelGrant: async () => {
        await answered;
        return { ...primary, supported: false, auth_kind: 'native_oauth', reason };
      },
    });
    const dialog = await openCreate(page);
    await dialog.getByLabel('Name', { exact: true }).fill('Hazel');
    const create = dialog.getByRole('button', { name: 'Create pebble', exact: true });
    await expect(create).toBeDisabled();
    const shown = dialog.getByText(reason.message, { exact: true });
    await expect(shown).toHaveCount(0);
    // A screen reader announces text only when it arrives in a live region that already exists.
    const regions = await dialog.getByRole('status').elementHandles();

    answer();
    // WebKit reports a fully shown line as a hair under 1.
    await expect(shown).toBeInViewport({ ratio: 0.99 });
    expect(
      await page.evaluate(([nodes, text]) => nodes.some((node) => node.textContent === text), [
        regions,
        reason.message,
      ] as const),
    ).toBe(true);
    await expect(create).toBeDisabled();
    await expect(create).toHaveAccessibleDescription(reason.message);
    const words = (await shown.boundingBox())!;
    const button = (await create.boundingBox())!;
    expect(button.y - (words.y + words.height)).toBeGreaterThanOrEqual(0);
    expect(button.y - (words.y + words.height)).toBeLessThan(80);
    await expect(dialog.getByRole('button', { name: 'Model and personality' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await page.screenshot({ path: info.outputPath(`${reason.code}.png`) });
  });
}

test('New pebble gives no reason when the model can be used', async ({ page, context }) => {
  await installFixture(context);
  const dialog = await openCreate(page);
  await dialog.getByLabel('Name', { exact: true }).fill('Hazel');
  const create = dialog.getByRole('button', { name: 'Create pebble', exact: true });
  await expect(create).toBeEnabled();
  await expect(create).toHaveAccessibleDescription('');
  await expect(
    dialog.getByRole('status').filter({ hasText: /primary model|Configure/ }),
  ).toHaveCount(0);
});
