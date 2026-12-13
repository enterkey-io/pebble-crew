/** Coalesces read-only snapshots. A confirmed mutation queues a fresh read after
 * any older in-flight snapshot; a superseded connection cannot share that flight. */
export class RosterLoader {
  private flight: { key: object; promise: Promise<void>; dirty: boolean } | undefined;
  load(
    key: object,
    read: (isCurrent: () => boolean) => Promise<void>,
    invalidate = false,
  ): Promise<void> {
    if (this.flight?.key === key) {
      this.flight.dirty ||= invalidate;
      return this.flight.promise;
    }
    const flight = { key, dirty: false, promise: Promise.resolve() };
    this.flight = flight;
    flight.promise = (async () => {
      do {
        flight.dirty = false;
        await read(() => this.flight === flight && !flight.dirty);
      } while (flight.dirty && this.flight === flight);
    })().finally(() => {
      if (this.flight === flight) this.flight = undefined;
    });
    return flight.promise;
  }
}

/**
 * Background roster reconciliation. While the event stream is live the bridge pushes
 * `workspace.changed`, so polling is only a slow safety net; otherwise it is the update path.
 */
export function rosterPollDelay(live: boolean, failures: number): number {
  return (live ? 30_000 : 5000) * 2 ** Math.min(failures, 3);
}
