import { useEffect } from 'react';

/** Chats the sidebar marks unread: shown Pebbles plus group chats. */
export function unreadChats(
  profiles: readonly string[],
  presence: Readonly<Record<string, { unread?: boolean }>>,
  rooms: readonly { unread?: unknown }[],
) {
  return (
    profiles.filter((profile) => presence[profile]?.unread).length +
    rooms.filter((room) => room.unread === true).length
  );
}

type Badging = {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/** Writes the unread count to the Home Screen icon. Alerts set it while the app is
 *  away; this corrects it whenever the app is in view. iOS shows it only after alerts
 *  are allowed. `undefined` means the count is not known yet and leaves it alone. */
export function syncAppBadge(count: number | undefined, badging: Badging = navigator as Badging) {
  if (count === undefined || !badging.setAppBadge || !badging.clearAppBadge) return;
  void (count > 0 ? badging.setAppBadge(count) : badging.clearAppBadge()).catch(() => undefined);
}

export function useAppBadge(count: number | undefined) {
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') syncAppBadge(count);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [count]);
}
