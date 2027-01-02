import { test, expect } from '@playwright/test';
import { installFixture } from './fixtures';
import { openCreate, primary, refusals } from './new-pebble-model-driver';

// Phone suites re-run this file; WebKit routes skip service-worker requests.
test.use({ serviceWorkers: 'block' });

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
    // Screen readers need a live region that exists before its text does. Speech is not tested.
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
  // The empty place for a reason takes no room from the fields: one 20 px form gap.
  const content = (await dialog.locator('.profile-content').boundingBox())!;
  const footer = (await dialog.locator('.profile-footer').boundingBox())!;
  expect(footer.y - (content.y + content.height)).toBeLessThanOrEqual(21);
});

for (const supported of [false, true]) {
  const before = supported ? 'a usable model' : 'a refusal';
  test(`New pebble trusts only the latest model lookup, after ${before}`, async ({
    page,
    context,
  }) => {
    const reason = refusals[0]!;
    const grant = supported
      ? { ...primary, supported: true, auth_kind: 'api_key', reason: null }
      : { ...primary, supported: false, auth_kind: 'native_oauth', reason };
    await installFixture(context, { modelGrant: () => grant });
    const dialog = await openCreate(page);
    const name = dialog.getByLabel('Name', { exact: true });
    await name.fill('Hazel');
    await dialog.getByLabel('Description', { exact: true }).fill('Keeps the shared calendar');
    await dialog.getByRole('button', { name: 'Model and personality' }).click();
    const personality = dialog.getByRole('textbox', { name: 'Personality', exact: true });
    await personality.fill('Patient and brief');
    const create = dialog.getByRole('button', { name: 'Create pebble', exact: true });
    const shown = dialog.getByText(reason.message, { exact: true });
    const model = dialog.getByText(`${primary.provider} · ${primary.model}`, { exact: true });
    const failure = dialog.getByText('Model settings could not be loaded.', { exact: true });
    await expect(model).toBeVisible();
    await expect(create).toBeEnabled({ enabled: supported });
    await expect(shown).toHaveCount(supported ? 0 : 1);

    let failing = true;
    await page.route('**/v1/rpc', async (route) => {
      if (failing && route.request().postDataJSON().operation === 'models.describe')
        return route.fulfill({ status: 400, json: { code: 'INVALID_REQUEST' } });
      await route.fallback();
    });
    const recover = () =>
      page.evaluate(() =>
        (window as unknown as { __expireConnection: () => void }).__expireConnection(),
      );
    await recover();
    await expect(failure).toBeVisible();
    // Create is also off while disconnected, so look once the connection is back.
    await expect(page.locator('.connection-status')).toHaveAttribute(
      'aria-label',
      'Hermes connected',
    );
    await expect(shown).toHaveCount(0);
    await expect(create).toBeDisabled();
    await expect(create).toHaveAccessibleDescription('');
    await expect(model).toHaveCount(0);
    await expect(dialog.getByText(/Configure your model/)).toHaveCount(0);
    await expect(name).toHaveValue('Hazel');
    await expect(dialog.getByLabel('Description', { exact: true })).toHaveValue(
      'Keeps the shared calendar',
    );
    await expect(personality).toHaveValue('Patient and brief');

    failing = false;
    await recover();
    await expect(model).toBeVisible();
    await expect(failure).toHaveCount(0);
    await expect(create).toBeEnabled({ enabled: supported });
    await expect(shown).toHaveCount(supported ? 0 : 1);
    await expect(name).toHaveValue('Hazel');
  });
}
