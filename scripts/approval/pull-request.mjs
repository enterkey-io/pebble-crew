/**
 * node scripts/approval/pull-request.mjs <owner/repo> <number> <commit>: may this commit merge
 * without waiting for Elliott? His yes is a line in the description naming the exact commit:
 * `Elliott approved <commit>: <link to his message>`, so a later push waits again.
 * Exit 0: yes. Exit 3: it waits. Anything else: unknown, so don't merge.
 */
import { execFileSync } from 'node:child_process';
import { needsApproval } from './paths.mjs';
import { report } from './report.mjs';

const [repository, number, commit] = process.argv.slice(2);
const read = (path) =>
  JSON.parse(
    execFileSync('gh', ['api', '--paginate', '--slurp', path], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }),
  ).flat();

const [pull] = read(`repos/${repository}/pulls/${number}`);
if (pull.head.sha !== commit) throw new Error(`#${number} moved to ${pull.head.sha}.`);
const files = read(`repos/${repository}/pulls/${number}/files?per_page=100`);
// GitHub lists at most 3,000 files. One it left out could be on the list.
if (files.length !== pull.changed_files)
  throw new Error('The list of changed files is incomplete.');

const waiting = needsApproval(
  files.flatMap((file) => [file.filename, file.previous_filename ?? []].flat()),
);
const approved = (pull.body ?? '')
  .split('\n')
  .some(
    (line) => /^Elliott approved ([0-9a-f]{40}): https:\/\/\S+$/.exec(line.trim())?.[1] === commit,
  );
if (waiting.length && approved) console.log(`Elliott approved ${commit}.`);
else {
  report(waiting);
  if (waiting.length)
    console.log(`Once he says yes, add: Elliott approved ${commit}: <link to his message>`);
}
