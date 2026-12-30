import { withDisposableOwner } from './fixture/disposable-owner.mjs';

// Runs a Playwright suite against a disposable owner. Arguments go to Playwright; without any, it
// runs the native owner suite.
const playwrightArguments = process.argv.slice(2);
await withDisposableOwner(async ({ run }) => {
  const { code, output, diagnostics } = await run(process.execPath, [
    'node_modules/@playwright/test/cli.js',
    'test',
    ...(playwrightArguments.length
      ? playwrightArguments
      : ['--config', 'playwright.owner.config.ts']),
  ]);
  console.log(output);
  if (code === 0) return;
  console.log('Synthetic native fixture diagnostics:', diagnostics);
  process.exitCode = 1;
});
