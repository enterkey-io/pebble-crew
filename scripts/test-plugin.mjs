/**
 * npm run test:plugin: the plugin's unit tests, in a Python environment of their own that is made
 * on first use and again when its requirements change.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const requirements = 'test/plugin/requirements.txt';
const environment = resolve('.local/plugin-tests');
const python = join(environment, 'bin/python');
const stamp = join(environment, 'requirements.sha256');
const wanted = createHash('sha256').update(readFileSync(requirements)).digest('hex');

function run(command, args) {
  const { status, error } = spawnSync(command, args, { stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) process.exit(status ?? 1);
}

if (!existsSync(python) || !existsSync(stamp) || readFileSync(stamp, 'utf8') !== wanted) {
  rmSync(environment, { recursive: true, force: true });
  run('python3', ['-m', 'venv', environment]);
  run(python, ['-m', 'pip', 'install', '--quiet', '-r', requirements]);
  writeFileSync(stamp, wanted);
}
run(python, ['-m', 'unittest', 'discover', '-s', 'test/plugin', '-p', 'test_*.py']);
