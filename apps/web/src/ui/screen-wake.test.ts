import { describe, expect, it } from 'vitest';
import { ScreenWake } from './screen-wake';

function browser() {
  const locks: { released: boolean; release: () => Promise<void> }[] = [];
  const state = { visible: true };
  const wakeLock = {
    request: async () => {
      const lock = {
        released: false,
        release: async () => {
          lock.released = true;
        },
      };
      locks.push(lock);
      return lock;
    },
  };
  return { locks, state, wake: new ScreenWake(wakeLock, () => state.visible) };
}

describe('screen wake during a call', () => {
  it('holds one lock while wanted, asks again after the app returns, and releases at the end', async () => {
    const { locks, state, wake } = browser();
    await wake.set(true);
    await wake.refresh();
    expect(locks).toHaveLength(1);
    // Leaving the screen drops the lock; coming back takes a new one.
    locks[0]!.released = true;
    state.visible = false;
    await wake.refresh();
    expect(locks).toHaveLength(1);
    state.visible = true;
    await wake.refresh();
    expect(locks).toHaveLength(2);
    await wake.set(false);
    expect(locks[1]!.released).toBe(true);
  });

  it('releases a lock that arrives after the call ended', async () => {
    const { locks, wake } = browser();
    const requested = wake.set(true);
    void wake.set(false);
    await requested;
    expect(locks).toHaveLength(1);
    expect(locks[0]!.released).toBe(true);
  });

  it('does nothing where the browser has no wake lock', async () => {
    await expect(new ScreenWake(undefined, () => true).set(true)).resolves.toBeUndefined();
  });
});
