import { expect, it } from 'vitest';
import { ApprovalCheck, approvalRetryDelay } from './approval-check';

function harness() {
  const reports: (string | undefined)[] = [];
  const timers: { run: () => void; ms: number; cleared: boolean }[] = [];
  const check = new ApprovalCheck((scope) => reports.push(scope), {
    set: (run, ms) => {
      const timer = { run, ms, cleared: false };
      timers.push(timer);
      return timer;
    },
    clear: (handle) => {
      if (handle) (handle as { cleared: boolean }).cleared = true;
    },
  });
  return { check, reports, timers };
}

it('backs off from 2 s to a one-minute ceiling', () => {
  expect([1, 2, 3, 4, 5, 9].map(approvalRetryDelay)).toEqual([
    2000, 5000, 15000, 30000, 60000, 60000,
  ]);
});

it('reports a failing conversation once and retries with growing delays', () => {
  const { check, reports, timers } = harness();
  let retries = 0;
  check.failed('a', () => retries++);
  check.failed('a', () => retries++);
  expect(timers.map((t) => t.ms)).toEqual([2000, 5000]);
  expect(timers[0]!.cleared).toBe(true);
  timers[1]!.run();
  expect(retries).toBe(1);
  expect(reports).toEqual(['a', 'a']);
});

it('a success clears the notice and the pending retry', () => {
  const { check, reports, timers } = harness();
  check.failed('a', () => undefined);
  check.succeeded('a');
  expect(reports).toEqual(['a', undefined]);
  expect(timers[0]!.cleared).toBe(true);
  check.failed('a', () => undefined);
  expect(timers[1]!.ms).toBe(2000);
});

it('another conversation starts over and ignores stale successes', () => {
  const { check, reports, timers } = harness();
  check.failed('a', () => undefined);
  check.failed('a', () => undefined);
  check.failed('b', () => undefined);
  expect(timers.at(-1)!.ms).toBe(2000);
  check.succeeded('a');
  expect(reports.at(-1)).toBe('b');
});
