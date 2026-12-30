/**
 * Everything a change passes before it merges, as package.json scripts. Steps in a stage run at the
 * same time; a stage starts once the one before it passed. The release check reads the finished
 * bundle.
 */
export const stages = [
  [
    'typecheck',
    'typecheck:worker',
    'lint',
    'format:check',
    'check:ui',
    'check:guide',
    'check:guards',
    'check:actions',
    'test',
    'test:plugin',
    'build:web',
    'build:client',
    'build:owner',
  ],
  ['check:release-ui'],
];
