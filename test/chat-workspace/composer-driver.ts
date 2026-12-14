import type { Locator } from '@playwright/test';

/**
 * The composer action folds away while the field is empty and grows back in as
 * Send once there is a draft (DESIGN.md, Composer action). Wait for that growth
 * to finish before measuring or pressing it.
 */
export async function settledAction(action: Locator): Promise<Locator> {
  await action.evaluate((node) =>
    Promise.all(node.getAnimations().map((animation) => animation.finished)),
  );
  return action;
}
