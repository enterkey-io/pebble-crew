import { expect, test as base } from '@playwright/test';
import type { Page, Request } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { owner } from './login';
import { enterSelectedChat, showHome } from '../chat-workspace/app-driver';

/** A flow that fails when the app is missing one of its own scripts or stylesheets. */
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const missing: string[] = [];
    const required = (request: Request) =>
      ['script', 'stylesheet'].includes(request.resourceType()) &&
      request.url().startsWith(baseURL!);
    page.on('requestfailed', (request) => {
      const reason = request.failure()!.errorText;
      // A reload cancels what is still loading.
      if (required(request) && reason !== 'net::ERR_ABORTED')
        missing.push(`${request.url()} ${reason}`);
    });
    page.on('response', (response) => {
      if (required(response.request()) && response.status() >= 400)
        missing.push(`${response.url()} ${response.status()}`);
    });
    await use(page);
    expect(missing, 'files the app could not load').toEqual([]);
  },
});

const fixture = (name: string) =>
  readFileSync(resolve(process.env.WORKSPACE_TEST_STATE!, name), 'utf8').trim();

/** The one-time code a new owner gets from their agent. */
const setupCode = () => fixture('setup-code.txt');

/** The folder the fake model asks to delete. It exists until the command really runs. */
export const protectedFolderExists = () =>
  existsSync(join(dirname(fixture('native-home.txt')), 'approval-target'));

/** What Hermes itself stored for one pebble, read from its own database. */
export function storedMessages(profile: string): { role: string; content: string }[] {
  const home = fixture('native-home.txt');
  const directory = profile === 'default' ? home : join(home, 'profiles', profile);
  const database = new DatabaseSync(join(directory, 'state.db'), {
    readOnly: true,
    timeout: 10000, // Hermes may be writing.
  });
  try {
    return database
      .prepare("SELECT role, content FROM messages WHERE role IN ('user', 'assistant') ORDER BY id")
      .all() as { role: string; content: string }[];
  } finally {
    database.close();
  }
}

export async function signIn(page: Page, password = owner.password) {
  await page.getByLabel('Username', { exact: true }).fill(owner.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export const composer = (page: Page) => page.getByLabel('Message', { exact: true });

/** Waits until the app is ready to use after a sign-in, in the chat it opens. */
export async function enterWorkspace(page: Page) {
  await enterSelectedChat(page);
  await expect(composer(page)).toBeEnabled({ timeout: 30000 });
}

/** Creates the login of a new owner and goes through the first start. */
export async function createLogin(page: Page) {
  await page.goto('/');
  await page.getByLabel('Private setup code').fill(setupCode());
  await page.getByLabel('Username', { exact: true }).fill(owner.username);
  await page.getByLabel('Password', { exact: true }).fill(owner.password);
  await page.getByLabel('Confirm password').fill(owner.password);
  await page.getByRole('button', { name: 'Create login', exact: true }).click();
  await page.getByRole('button', { name: 'Start chatting', exact: true }).click({ timeout: 30000 });
  await page.getByRole('button', { name: 'Not now', exact: true }).click();
  await expect(composer(page)).toBeEnabled({ timeout: 30000 });
}

/** Opens the app and signs in. */
export async function openWorkspace(page: Page) {
  await page.goto('/');
  await signIn(page);
  await enterWorkspace(page);
}

const newMenu = (page: Page) => page.getByRole('button', { name: 'New', exact: true });

/** Shows the chat list once the app has loaded. A phone shows it as its own page. */
export async function openList(page: Page) {
  const back = page.getByRole('button', { name: 'Toggle navigation', exact: true });
  await expect(newMenu(page).or(back).first()).toBeVisible({ timeout: 30000 });
  await showHome(page);
}

/** Opens one pebble's chat from the list. */
export async function openPebble(page: Page, name: string) {
  await openList(page);
  await page.getByRole('button', { name: new RegExp(`^${name}\\b.*Bot Chat$`) }).click();
  await expect(page.locator('.chat-title')).toContainText(name);
  await expect(composer(page)).toBeEnabled({ timeout: 30000 });
}

/** Picks an entry of the New menu. */
export async function startNew(page: Page, item: string) {
  await openList(page);
  await newMenu(page).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
}
