import { describe, expect, it, vi } from 'vitest';
import { syncAppBadge, unreadChats } from './app-badge';

describe('app badge', () => {
  it('counts the unread Pebbles shown in the sidebar and unread group chats', () => {
    expect(
      unreadChats(
        ['arlo', 'mica', 'sage'],
        { arlo: { unread: true }, mica: { unread: false }, hidden: { unread: true } },
        [{ unread: true }, { unread: false }, {}],
      ),
    ).toBe(2);
  });

  it('shows the count, clears it at zero, and waits while the count is unknown', () => {
    const badging = {
      setAppBadge: vi.fn(async () => undefined),
      clearAppBadge: vi.fn(async () => undefined),
    };
    syncAppBadge(undefined, badging);
    expect(badging.setAppBadge).not.toHaveBeenCalled();
    expect(badging.clearAppBadge).not.toHaveBeenCalled();
    syncAppBadge(2, badging);
    expect(badging.setAppBadge).toHaveBeenCalledWith(2);
    syncAppBadge(0, badging);
    expect(badging.clearAppBadge).toHaveBeenCalledTimes(1);
    expect(() => syncAppBadge(1, {})).not.toThrow();
  });
});
