import { createLogin, test } from '../core-flows/owner';

test('sign in as the disposable owner', async ({ page, context }) => {
  await createLogin(page);
  await context.storageState({ path: process.env.EXPLORE_SESSION! });
});
