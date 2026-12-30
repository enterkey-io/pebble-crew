import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readActions } from './read-actions.mjs';
import { namesAction, namesInTest } from './tested-names.mjs';

/** The shared components have no actions of their own, and the lab isn't the app. */
const NOT_A_SCREEN = /\.test\.|\/ui-lab\/|\/components\/(ui|ai-elements)\//;

const NOT_A_BROWSER_TEST = /\.test\.|\/fixtures\//;

const tracked = (pattern) =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', pattern], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => file && existsSync(file));

/** Each action of the app, with the screens that offer it and the browser tests that name it. */
export function actionCoverage() {
  const tests = tracked('test/*.ts')
    .filter((file) => !NOT_A_BROWSER_TEST.test(file))
    .map((file) => ({
      file,
      names: namesInTest(readFileSync(file, 'utf8')),
    }));
  const screens = new Map();
  for (const file of tracked('apps/web/src/*.tsx').filter((file) => !NOT_A_SCREEN.test(file)))
    for (const action of readActions(readFileSync(file, 'utf8')))
      screens.set(action, [...(screens.get(action) ?? []), file]);
  return [...screens]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([action, files]) => ({
      action,
      screens: files,
      tests: tests.filter(({ names }) => namesAction(names, action)).map(({ file }) => file),
    }));
}

/** Where the actions and the list of ones no test names yet disagree. */
export function coverageProblems(coverage, untested) {
  const byAction = new Map(coverage.map((entry) => [entry.action, entry]));
  const listed = new Set(untested);
  return [
    ...coverage
      .filter(({ action, tests }) => !tests.length && !listed.has(action))
      .map(({ action, screens }) => `No browser test uses "${action}" (${screens.join(', ')}).`),
    ...untested
      .filter((action) => byAction.get(action)?.tests.length !== 0)
      .map((action) => `"${action}" is tested or gone. Remove it from untested.json.`),
  ];
}
