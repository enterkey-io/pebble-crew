import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { runStages } from '../../scripts/check/run-stages.mjs';
import { stages } from '../../scripts/check/stages.mjs';

async function run(stages, failing = []) {
  const started = [];
  const lines = [];
  const passed = await runStages(stages, {
    runScript: async (script) => {
      started.push(script);
      await null;
      return { passed: !failing.includes(script), output: `${script} says why` };
    },
    now: () => 0,
    log: (line) => lines.push(line),
  });
  return { passed, started, output: lines.join('\n') };
}

test('a failing step lets its stage finish, explains itself and stops the next stage', async () => {
  const { passed, started, output } = await run([['types', 'lint'], ['release']], ['types']);
  expect(passed).toBe(false);
  expect(started).toEqual(['types', 'lint']);
  expect(output).toContain('FAILED types');
  expect(output).toContain('types says why');
  expect(output).not.toContain('lint says why');
});

test('passes only after every stage ran', async () => {
  const { passed, started } = await run([['types'], ['release']]);
  expect(passed).toBe(true);
  expect(started).toEqual(['types', 'release']);
});

test('every step is a script that exists', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(stages.flat().filter((script) => !scripts[script])).toEqual([]);
});
