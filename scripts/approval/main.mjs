/**
 * npm run check:approval [-- <commit>]: does a branch change anything Elliott approves first?
 * With `--stdin`, reads the changed files from standard input, one per line.
 * Exit 0: no. Exit 3: yes, with the files. Anything else: unknown, so treat it as yes.
 */
import { readFileSync } from 'node:fs';
import { changedFiles } from './changed-files.mjs';
import { needsApproval } from './paths.mjs';

const target = process.argv[2] ?? 'HEAD';
const files =
  target === '--stdin' ? readFileSync(0, 'utf8').split('\n').filter(Boolean) : changedFiles(target);
if (!files.length) throw new Error('No changed files to check.');

const waiting = needsApproval(files);
if (waiting.length) {
  console.log("Needs Elliott's approval before it merges:");
  for (const { file, reason } of waiting) console.log(`- ${file} (${reason})`);
  process.exitCode = 3;
} else {
  console.log("Merges without Elliott's approval, unless it changes who can sign in elsewhere.");
}
