import { test, expect } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { installFixture } from '../chat-workspace/fixtures';
import { openCreate, primary, refusals } from '../chat-workspace/new-pebble-model-driver';
import '../chat-workspace/new-pebble-model.spec';

test.use({ serviceWorkers: 'block' });

/** The height of the part of a field that its scrolling area actually shows. */
async function shownHeight(field: Locator) {
  return field.evaluate((node) => {
    const area = node.closest('.profile-content')!.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return Math.max(0, Math.min(box.bottom, area.bottom) - Math.max(box.top, area.top));
  });
}

test('the focused field stays usable beside the reason while the keyboard is open', async ({
  page,
  context,
}, info) => {
  // Automation cannot open a phone keyboard: drive the visual viewport the layout follows.
  await page.setViewportSize({ width: 390, height: 664 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        width: 390,
        height: 664,
        offsetLeft: 0,
        offsetTop: 0,
        scale: 1,
      }),
    });
  });
  const reason = refusals[0]!;
  await installFixture(context, {
    modelGrant: () => ({ ...primary, supported: false, auth_kind: 'native_oauth', reason }),
  });
  const dialog = await openCreate(page);
  const shown = dialog.getByText(reason.message, { exact: true });
  const create = dialog.getByRole('button', { name: 'Create pebble', exact: true });
  await expect(shown).toBeInViewport({ ratio: 0.99 });
  const keyboard = (height: number) =>
    page.evaluate((height) => {
      Object.assign(visualViewport!, { height });
      visualViewport!.dispatchEvent(new Event('resize'));
    }, height);
  await dialog.getByRole('button', { name: 'Model and personality' }).click();
  for (const label of ['Name', 'Description', 'Instructions', 'Personality']) {
    const field = dialog.getByRole('textbox', { name: label, exact: true });
    await keyboard(664);
    await expect.poll(async () => (await dialog.boundingBox())!.height).toBeGreaterThan(350);
    await field.focus();
    await keyboard(350);
    await expect.poll(async () => (await dialog.boundingBox())!.height).toBeLessThanOrEqual(350);
    await field.press('a');
    const box = (await field.boundingBox())!;
    // The whole field, or for a tall text box at least two lines of it.
    await expect
      .poll(() => shownHeight(field), label)
      .toBeGreaterThanOrEqual(Math.min(box.height, 44) - 1);
    // Room for a text box and its label.
    expect((await dialog.locator('.profile-content').boundingBox())!.height).toBeGreaterThanOrEqual(
      100,
    );
    // Create pebble stays above the keyboard.
    const button = (await create.boundingBox())!;
    expect(button.y + button.height).toBeLessThanOrEqual(350);
    await page.screenshot({ path: info.outputPath(`keyboard-${label}.png`) });
  }
  await expect(create).toHaveAccessibleDescription(reason.message);
  await dialog.getByRole('textbox', { name: 'Personality', exact: true }).blur();
  await keyboard(664);
  await expect(shown).toBeInViewport({ ratio: 0.99 });
  await expect(create).toHaveAccessibleDescription(reason.message);
});
