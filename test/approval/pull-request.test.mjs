import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterEach, expect, test } from 'vitest';

const commit = 'a'.repeat(40);
const directories = [];
afterEach(() => directories.splice(0).forEach((path) => rmSync(path, { recursive: true })));

/** Runs the merge gate against a stand-in for GitHub holding one pull request. */
function gate({ files, body = null, head = commit, changed_files = files.length }) {
  const directory = mkdtempSync(join(tmpdir(), 'pebble-gate-'));
  directories.push(directory);
  const pull = JSON.stringify([{ head: { sha: head }, body, changed_files }]);
  const gh = join(directory, 'gh');
  writeFileSync(
    gh,
    `#!${process.execPath}
process.stdout.write(process.argv.at(-1).includes('/files') ? ${JSON.stringify(JSON.stringify([files]))} : ${JSON.stringify(pull)});`,
  );
  chmodSync(gh, 0o755);
  return spawnSync(process.execPath, ['scripts/approval/pull-request.mjs', 'o/r', '7', commit], {
    env: { ...process.env, PATH: directory + delimiter + process.env.PATH },
    encoding: 'utf8',
  });
}
const screen = { filename: 'apps/web/src/OrgChart.tsx' };
const signIn = { filename: 'packages/owner-service/src/service.ts' };
const approval = (sha) => `## Change\r\n\r\nElliott approved ${sha}: https://claude.ai/x\r\n`;

test('a screen change merges by itself and a sign-in change waits, named with its reason', () => {
  expect(gate({ files: [screen] }).status).toBe(0);
  const waiting = gate({ files: [screen, signIn] });
  expect(waiting.status).toBe(3);
  expect(waiting.stdout).toContain(`- ${signIn.filename} (sign-in)`);
  expect(waiting.stdout).not.toContain('OrgChart');
});

test('moving a sign-in file elsewhere still waits', () => {
  const moved = { filename: 'packages/other.ts', previous_filename: signIn.filename };
  expect(gate({ files: [moved] }).status).toBe(3);
});

test('an approval counts for the commit it names and not for a later push', () => {
  expect(gate({ files: [signIn], body: approval(commit) }).status).toBe(0);
  expect(gate({ files: [signIn], body: approval('b'.repeat(40)) }).status).toBe(3);
});

test('a newer push or an incomplete file list never merges', () => {
  expect([0, 3]).not.toContain(gate({ files: [screen], head: 'b'.repeat(40) }).status);
  expect([0, 3]).not.toContain(gate({ files: [screen], changed_files: 2 }).status);
});
