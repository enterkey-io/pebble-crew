import { Linter } from 'eslint';
import { expect, it } from 'vitest';
import { noSourceTextInTests } from '../../scripts/lint/no-source-text-in-tests.mjs';

const problems = (code) =>
  new Linter()
    .verify(code, {
      plugins: { tests: { rules: { source: noSourceTextInTests } } },
      rules: { 'tests/source': 'error' },
    })
    .map(({ message }) => message);

it.each([
  "import { readFileSync } from 'node:fs'; readFileSync('apps/web/src/App.tsx', 'utf8')",
  'import { readFileSync } from "node:fs"; readFileSync(`packages/core/src/bridge-protocol.ts`, "utf8")',
  "import { readFile } from 'node:fs/promises'; readFile('plugins/bot-web/server.py', 'utf8')",
  "import { readFileSync, readdirSync } from 'node:fs'; readdirSync('apps/web/src')",
])('refuses %s', (code) => {
  expect(problems(code).length).toBeGreaterThan(0);
});

it.each([
  "import { readFileSync } from 'node:fs'; readFileSync('apps/web/public/_headers', 'utf8')",
  "import { readFileSync } from 'node:fs'; readFileSync('apps/owner-worker/migrations/0001_owner.sql', 'utf8')",
  "import { readFileSync } from 'node:fs'; readFileSync('test/fixtures/media-references.json', 'utf8')",
  "import { readFileSync } from 'node:fs'; readFileSync('apps/web/src/ui/layout.css', 'utf8')",
  "import { readFileSync } from 'node:fs'; readFileSync(file, 'utf8')",
  "import { readFileSync } from 'node:fs'; JSON.parse(readFileSync('package.json', 'utf8'))",
  "const path = 'apps/web/src/App.tsx'",
])('allows %s', (code) => {
  expect(problems(code)).toEqual([]);
});
