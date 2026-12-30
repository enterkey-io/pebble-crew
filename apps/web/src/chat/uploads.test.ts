import { expect, it } from 'vitest';
import * as fc from 'fast-check';
import { attachmentBatchRefusal } from './uploads';

const FILE_LIMIT = 10 * 1024 * 1024;
const SEND_LIMIT = 25 * 1024 * 1024;
const COUNT_LIMIT = 5;
const RUNS = { numRuns: 300 };

type Sized = { size: number };

function expectedRefusal(current: readonly Sized[], incoming: readonly Sized[]): boolean {
  if (incoming.some((file) => file.size <= 0 || file.size > FILE_LIMIT)) return true;
  if (current.length + incoming.length > COUNT_LIMIT) return true;
  const total = [...current, ...incoming].reduce((sum, file) => sum + file.size, 0);
  return total > SEND_LIMIT;
}

function sizes(values: number[]): Sized[] {
  return values.map((size) => ({ size }));
}

const fileSize = fc.oneof(
  fc.integer({ min: 0, max: 64 }),
  fc.integer({ min: 1, max: FILE_LIMIT + 2 }),
  fc.constantFrom(0, 1, FILE_LIMIT - 1, FILE_LIMIT, FILE_LIMIT + 1, SEND_LIMIT, SEND_LIMIT + 1),
);

it('refuses a draft batch exactly when independent size, count, or total math says so', () => {
  fc.assert(
    fc.property(
      fc.array(fileSize, { maxLength: 8 }),
      fc.array(fileSize, { maxLength: 8 }),
      (currentSizes, incomingSizes) => {
        const current = sizes(currentSizes);
        const incoming = sizes(incomingSizes);
        const refused = attachmentBatchRefusal(current, incoming) !== undefined;
        expect(refused).toBe(expectedRefusal(current, incoming));
      },
    ),
    RUNS,
  );
  for (const [currentSizes, incomingSizes] of [
    [[SEND_LIMIT - 1], [1]],
    [[SEND_LIMIT], [1]],
    [[FILE_LIMIT, FILE_LIMIT], [5 * 1024 * 1024]],
    [[FILE_LIMIT, FILE_LIMIT], [5 * 1024 * 1024 + 1]],
    [[], [1, 1, 1, 1, 1]],
    [[], [1, 1, 1, 1, 1, 1]],
    [[], [0]],
    [[], [FILE_LIMIT]],
    [[], [FILE_LIMIT + 1]],
  ] as const) {
    const current = sizes([...currentSizes]);
    const incoming = sizes([...incomingSizes]);
    expect(attachmentBatchRefusal(current, incoming) !== undefined).toBe(
      expectedRefusal(current, incoming),
    );
  }
});

it('accepts each per-file boundary and refuses empty files and one byte past 10 MiB', () => {
  for (const size of [1, FILE_LIMIT - 1, FILE_LIMIT])
    expect(attachmentBatchRefusal([], sizes([size]))).toBeUndefined();
  for (const size of [0, FILE_LIMIT + 1])
    expect(attachmentBatchRefusal([], sizes([size]))).toBe(
      'Attach up to 5 files, 10 MB each and 25 MB in total.',
    );
});

it('counts files already on the draft and refuses a sixth file or a 25 MiB overflow', () => {
  expect(attachmentBatchRefusal(sizes([1, 1, 1, 1]), sizes([1]))).toBeUndefined();
  expect(attachmentBatchRefusal(sizes([1, 1, 1, 1, 1]), sizes([1]))).toBe(
    'Attach up to 5 files, 10 MB each and 25 MB in total.',
  );
  expect(attachmentBatchRefusal([], sizes([1, 1, 1, 1, 1, 1]))).toBe(
    'Attach up to 5 files, 10 MB each and 25 MB in total.',
  );
  expect(attachmentBatchRefusal(sizes([SEND_LIMIT - 1]), sizes([1]))).toBeUndefined();
  expect(attachmentBatchRefusal(sizes([SEND_LIMIT]), sizes([1]))).toBe(
    'Attach up to 5 files, 10 MB each and 25 MB in total.',
  );
  expect(
    attachmentBatchRefusal(sizes([FILE_LIMIT, FILE_LIMIT]), sizes([5 * 1024 * 1024])),
  ).toBeUndefined();
  expect(
    attachmentBatchRefusal(sizes([FILE_LIMIT, FILE_LIMIT]), sizes([5 * 1024 * 1024 + 1])),
  ).toBe('Attach up to 5 files, 10 MB each and 25 MB in total.');
});

it('adds sizes across several incoming files instead of checking each file alone', () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 1, max: FILE_LIMIT }), { minLength: 1, maxLength: 5 }),
      (incomingSizes) => {
        const incoming = sizes(incomingSizes);
        const total = incomingSizes.reduce((sum, size) => sum + size, 0);
        const refused = attachmentBatchRefusal([], incoming) !== undefined;
        const overCount = incomingSizes.length > COUNT_LIMIT;
        const overFile = incomingSizes.some((size) => size > FILE_LIMIT);
        expect(refused).toBe(overCount || overFile || total > SEND_LIMIT);
      },
    ),
    RUNS,
  );
  const fiveMiB = 5 * 1024 * 1024;
  expect(
    attachmentBatchRefusal([], sizes([fiveMiB, fiveMiB, fiveMiB, fiveMiB, fiveMiB])),
  ).toBeUndefined();
  expect(attachmentBatchRefusal([], sizes([fiveMiB, fiveMiB, fiveMiB, fiveMiB, fiveMiB + 1]))).toBe(
    'Attach up to 5 files, 10 MB each and 25 MB in total.',
  );
});
