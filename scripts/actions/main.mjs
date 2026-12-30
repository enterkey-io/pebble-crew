// Lists every action a person can take, or with --check refuses a new one no browser test uses.
import { readFileSync } from 'node:fs';
import { actionCoverage, coverageProblems } from './coverage.mjs';

const coverage = actionCoverage();
if (process.argv.includes('--check')) {
  const untested = JSON.parse(readFileSync(new URL('untested.json', import.meta.url), 'utf8'));
  const problems = coverageProblems(coverage, untested);
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exitCode = 1;
  else console.log(`${coverage.length} actions, ${untested.length} without a browser test.`);
} else {
  for (const { action, screens, tests } of coverage)
    console.log(`${action}\n  on ${screens.join(', ')}\n  in ${tests.join(', ') || 'no test yet'}`);
}
