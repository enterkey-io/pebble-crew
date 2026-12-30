import { expect } from '@playwright/test';
import {
  composer,
  enterWorkspace,
  openList,
  openPebble,
  openWorkspace,
  owner,
  protectedFolderExists,
  setupCode,
  signIn,
  startNew,
  storedMessages,
  test,
} from './owner';

// One disposable owner, from first use on. Each flow leaves the app ready for the next.
test.describe.configure({ mode: 'serial' });

test('sign in: create the login once, then only the right password opens the app', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Private setup code').fill(setupCode());
  await page.getByLabel('Username', { exact: true }).fill(owner.username);
  await page.getByLabel('Password', { exact: true }).fill(owner.password);
  await page.getByLabel('Confirm password').fill(owner.password);
  await page.getByRole('button', { name: 'Create login', exact: true }).click();
  await page.getByRole('button', { name: 'Start chatting', exact: true }).click({ timeout: 30000 });
  await page.getByRole('button', { name: 'Not now', exact: true }).click();
  await expect(composer(page)).toBeEnabled({ timeout: 30000 });

  await openList(page);
  await page.getByRole('button', { name: 'Your account' }).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  const session = () =>
    page.request.get('/api/auth/get-session').then((response) => response.json());
  await signIn(page, 'synthetic-incorrect-password');
  await expect(page.getByRole('alert')).toHaveText('Incorrect username or password.');
  expect(await session()).toBeNull();
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toHaveCount(0);
  expect(await session()).toMatchObject({ user: { username: owner.username } });
  await enterWorkspace(page);
});

test('chat: a message gets its reply, and Hermes keeps both', async ({ page }) => {
  await openWorkspace(page);
  await openPebble(page, 'Beta');
  const text = 'Please confirm the core chat flow.';
  await composer(page).fill(text);
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  const log = page.getByRole('log');
  await expect(log.locator('[data-message-role="user"]').filter({ hasText: text })).toHaveCount(1);
  await expect(log).toContainText('Native fixture reply', { timeout: 30000 });
  await page.reload();
  await openPebble(page, 'Beta');
  await expect(log.locator('[data-message-role="user"]').filter({ hasText: text })).toHaveCount(1);
  const keptAfterMessage = () => {
    const stored = storedMessages('beta');
    const sent = stored.findIndex(({ role, content }) => role === 'user' && content.includes(text));
    return sent < 0 ? [] : stored.slice(sent + 1).map(({ content }) => content);
  };
  await expect.poll(keptAfterMessage).toContain('Native fixture reply');
});

test('approve: a risky command runs only after the owner allows it', async ({ page }) => {
  await openWorkspace(page);
  await openPebble(page, 'Beta');
  await composer(page).fill('nativeapproval: clean up the old folder');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  const queue = page.getByRole('region', { name: 'Waiting for your input', exact: true });
  await expect(queue).toBeVisible({ timeout: 30000 });
  expect(protectedFolderExists()).toBe(true);
  await queue.getByRole('button', { name: 'Allow once', exact: true }).click();
  await expect.poll(protectedFolderExists, { timeout: 30000 }).toBe(false);
  await expect(queue).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0, {
    timeout: 30000,
  });
});

test('create: a new pebble says hello and can be messaged', async ({ page }) => {
  await openWorkspace(page);
  await startNew(page, 'New pebble');
  await page.getByRole('button', { name: 'Create new pebble', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Nova');
  await page.getByLabel('Title', { exact: true }).fill('Analyst');
  await page.getByLabel('Description', { exact: true }).fill('Core flow pebble');
  await page.getByRole('button', { name: 'Create pebble', exact: true }).click();
  await expect(page.locator('.chat-title')).toContainText('Nova', { timeout: 30000 });
  await expect(page.getByRole('log')).toContainText('Native fixture reply', { timeout: 30000 });
  await composer(page).fill('Hello Nova');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect
    .poll(() => storedMessages('nova').filter(({ content }) => content === 'Hello Nova').length)
    .toBe(1);
});

test('tasks: a task on a new project board stays assigned after a reload', async ({ page }) => {
  await openWorkspace(page);
  await startNew(page, 'New project board');
  await page.getByLabel('Name', { exact: true }).fill('Core project');
  await page.getByRole('button', { name: 'Create project board', exact: true }).click();
  await page.getByRole('button', { name: 'View Board', exact: true }).click();
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Core task');
  await page.getByRole('combobox', { name: 'Assigned to', exact: true }).click();
  await page.getByRole('option', { name: 'Beta', exact: true }).click();
  await page.getByRole('button', { name: 'Create task', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Task', exact: true })).toHaveCount(0);
  await page.reload();
  await openList(page);
  await page.getByRole('radio', { name: 'Tasks', exact: true }).click();
  await page.getByRole('button', { name: /^Core project(?: \d+)?$/ }).click();
  await page.getByRole('button', { name: 'Open task Core task', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Assigned to', exact: true })).toContainText(
    'Beta',
  );
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Task', exact: true })).toHaveCount(0);
});
