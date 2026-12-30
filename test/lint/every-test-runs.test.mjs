import { Linter } from 'eslint';
import { expect, it } from 'vitest';
import { everyTestRuns } from '../../scripts/lint/every-test-runs.mjs';

const problems = (code) =>
  new Linter()
    .verify(code, {
      plugins: { tests: { rules: { runs: everyTestRuns } } },
      rules: { 'tests/runs': 'error' },
    })
    .map(({ message }) => message);

it.each([
  "it.only('a', run)",
  'it.only.each(rows)("a", run)',
  "test.describe.serial.only('a', run)",
  "test.fixme('a', run)",
  "it.todo('a')",
  "it.fails('a', run)",
  "test.skip('a', run)",
  'it.skip(name, run)',
  'it.skip(name, () => {})',
  'describe.skip.each(rows)("a", run)',
  'test.skip()',
])('refuses %s', (code) => {
  expect(problems(code)).toHaveLength(1);
});

it.each([
  "test.skip(isMobile, 'Desktop only')",
  "test.skip(({ browserName }) => browserName !== 'chromium', 'Needs CDP')",
  "it.each(rows)('a', run)",
  'items.skip(2); expect.fail()',
])('allows %s', (code) => {
  expect(problems(code)).toEqual([]);
});
