import { execFileSync } from 'node:child_process';

/** Every file `head` changes since it left main. A renamed file shows under both names. */
export function changedFiles(head, directory = process.cwd()) {
  return execFileSync(
    'git',
    ['diff', '--name-only', '--no-renames', '--no-relative', '-z', `origin/main...${head}`],
    { cwd: directory, encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean);
}
