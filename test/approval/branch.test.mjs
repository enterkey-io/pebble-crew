import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { changedFiles } from '../../scripts/approval/changed-files.mjs';
import { approvalPaths } from '../../scripts/approval/paths.mjs';

const directories = [];
afterEach(() => directories.splice(0).forEach((path) => rmSync(path, { recursive: true })));

test('every listed path exists, so a rename cannot slip off the list', () => {
  expect(approvalPaths.map(({ path }) => path).filter((path) => !existsSync(path))).toEqual([]);
});

test('a moved file is seen under both names, accents included', () => {
  const repository = mkdtempSync(join(tmpdir(), 'pebble-approval-'));
  directories.push(repository);
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
      cwd: repository,
    });
  git('init', '-q');
  mkdirSync(join(repository, 'auth'));
  writeFileSync(join(repository, 'auth/trust.py'), 'value = 1');
  git('add', '-A');
  git('commit', '-qm', 'base');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  git('mv', 'auth/trust.py', 'moved.py');
  writeFileSync(join(repository, 'é.py'), '');
  git('add', '-A');
  git('commit', '-qm', 'change');
  expect(changedFiles('HEAD', repository).sort()).toEqual(['auth/trust.py', 'moved.py', 'é.py']);
});
