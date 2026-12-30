/**
 * npm run check:approval [-- <commit>]: does a branch change anything Elliott approves first?
 * Exit 0: no. Exit 3: yes, with the files. Anything else: unknown, so treat it as yes.
 */
import { changedFiles } from './changed-files.mjs';
import { needsApproval } from './paths.mjs';
import { report } from './report.mjs';

const files = changedFiles(process.argv[2] ?? 'HEAD');
if (!files.length) throw new Error('No committed changes to check.');
report(needsApproval(files));
