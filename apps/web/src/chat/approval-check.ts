/**
 * A failing pending-approvals read must not block the chat or loop the
 * connection. The check backs off and reports a quiet notice for its
 * conversation until a read succeeds.
 */
export const APPROVAL_RETRY_MS = [2_000, 5_000, 15_000, 30_000, 60_000] as const;

export function approvalRetryDelay(failures: number) {
  return APPROVAL_RETRY_MS[Math.min(Math.max(failures, 1), APPROVAL_RETRY_MS.length) - 1]!;
}

type Timers = {
  set: (run: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};
const browserTimers: Timers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export class ApprovalCheck {
  #scope: string | undefined;
  #failures = 0;
  #timer: unknown;

  constructor(
    private readonly report: (failingScope: string | undefined) => void,
    private readonly timers: Timers = browserTimers,
  ) {}

  /** A read for `scope` succeeded: clear the notice and any pending retry. */
  succeeded(scope: string) {
    if (scope !== this.#scope) return;
    this.reset();
  }

  /** A read for `scope` failed: show the notice and retry after a backoff. */
  failed(scope: string, retry: () => void) {
    if (scope !== this.#scope) {
      this.reset();
      this.#scope = scope;
    }
    this.#failures++;
    this.timers.clear(this.#timer);
    this.#timer = this.timers.set(retry, approvalRetryDelay(this.#failures));
    this.report(scope);
  }

  reset() {
    this.timers.clear(this.#timer);
    this.#timer = undefined;
    this.#failures = 0;
    if (this.#scope !== undefined) {
      this.#scope = undefined;
      this.report(undefined);
    }
  }
}
