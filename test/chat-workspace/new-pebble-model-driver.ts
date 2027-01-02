import type { Page } from '@playwright/test';
import { openApp, showHome } from './app-driver';

export const primary = {
  source: 'default',
  provider: 'openai-codex',
  model: 'fixture-model',
  fingerprint: 'synthetic-model-grant',
};

export async function openCreate(page: Page) {
  await openApp(page);
  await showHome(page);
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New pebble', exact: true }).click();
  await page.getByRole('button', { name: 'Create new pebble', exact: true }).click();
  return page.getByRole('dialog', { name: 'New pebble', exact: true });
}

export const refusals = [
  {
    code: 'NATIVE_UPGRADE_REQUIRED',
    message:
      'This Hermes version can’t share a Codex login with a new pebble. To create one, choose an API key or custom provider for your primary model in Hermes.',
  },
  { code: 'AUTH_MISSING', message: 'Set up the selected provider’s API key in Hermes first.' },
];
