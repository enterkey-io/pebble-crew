import { useEffect } from 'react';

type Sentinel = { released: boolean; release: () => Promise<void> };
type WakeLock = { request: (type: 'screen') => Promise<Sentinel> };

/**
 * Keeps the screen on while `wanted`. The browser drops the lock whenever the app
 * leaves the screen, so it is asked for again each time the app comes back. On iPhone
 * this works in the Home Screen app from iOS 18.4; elsewhere it quietly does nothing.
 */
export class ScreenWake {
  #wanted = false;
  #lock: Sentinel | undefined;
  #pending: Promise<void> | undefined;

  constructor(
    private readonly wakeLock: WakeLock | undefined,
    private readonly visible: () => boolean,
  ) {}

  set(wanted: boolean) {
    this.#wanted = wanted;
    return this.refresh();
  }

  /** Call when visibility changes. */
  refresh(): Promise<void> {
    if (!this.#wanted) {
      const lock = this.#lock;
      this.#lock = undefined;
      return lock && !lock.released ? lock.release().catch(() => undefined) : Promise.resolve();
    }
    if (!this.wakeLock || !this.visible() || (this.#lock && !this.#lock.released) || this.#pending)
      return this.#pending ?? Promise.resolve();
    this.#pending = this.wakeLock
      .request('screen')
      .then((lock) => {
        this.#lock = lock;
        // The call may have ended while the request was in flight.
        if (!this.#wanted) return this.refresh();
      })
      .catch(() => undefined)
      .finally(() => (this.#pending = undefined));
    return this.#pending;
  }
}

export function useScreenWake(wanted: boolean) {
  useEffect(() => {
    if (!wanted) return;
    const wake = new ScreenWake(
      (navigator as Navigator & { wakeLock?: WakeLock }).wakeLock,
      () => document.visibilityState === 'visible',
    );
    const refresh = () => void wake.refresh();
    void wake.set(true);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      void wake.set(false);
    };
  }, [wanted]);
}
