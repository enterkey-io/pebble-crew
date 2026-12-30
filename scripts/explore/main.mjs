// Wanders through a disposable owner's app at random with Bombadil, on a desktop and a phone, and
// reports where a rule of test/explore/spec.ts broke. Takes the seconds to wander; 120 without.
import { chmod, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { withDisposableOwner } from '../fixture/disposable-owner.mjs';
import { trusting } from '../fixture/disposable-browser.ts';
import { findingsOf } from './findings.mjs';

const SECONDS = Number(process.argv[2] ?? 120);
const DEVICES = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 412, height: 839 },
];
const folder = resolve('test-results/explore');

/** Bombadil takes a browser but no arguments for it, so this one brings its own. */
async function browserTrusting(certificate) {
  const { args, executablePath = chromium.executablePath() } = trusting(certificate).launchOptions;
  const path = join(folder, 'browser.sh');
  await writeFile(path, `#!/bin/sh\nexec '${executablePath}' ${args.join(' ')} "$@"\n`);
  await chmod(path, 0o700);
  return path;
}

await mkdir(folder, { recursive: true });
const findings = await withDisposableOwner(async ({ origin, certificate, run }) => {
  const session = join(folder, 'session.json');
  const signIn = await run(
    process.execPath,
    ['node_modules/@playwright/test/cli.js', 'test', '--config', 'playwright.explore.config.ts'],
    { EXPLORE_SESSION: session },
  );
  if (signIn.code !== 0) return [`Could not sign in: ${signIn.output}`];
  const { default: state } = await import(session, { with: { type: 'json' } });
  const cookies = state.cookies.flatMap(({ name, value }) => [
    '--cookie',
    `${name}=${value}; Path=/; Secure; HttpOnly`,
  ]);
  const browser = await browserTrusting(certificate);

  const explored = await Promise.all(
    DEVICES.map(async ({ name, width, height }) => {
      const trace = join(folder, `${name}.trace`);
      const result = await run(
        'node_modules/.bin/bombadil',
        [
          ...[
            'browser',
            'test',
            `${origin}/`,
            'test/explore/spec.ts',
            '--headless',
            '--no-sandbox',
          ],
          ...['--time-limit', `${SECONDS}s`, '--output-path', trace, '--output-path-overwrite'],
          ...['--width', String(width), '--height', String(height), ...cookies],
        ],
        { CHROME: browser },
      );
      await writeFile(join(folder, `${name}.log`), result.output);
      return findingsOf(result).map((finding) => `${finding} (${name}, ${trace})`);
    }),
  );
  return explored.flat();
});
for (const finding of findings) console.error(finding);
if (findings.length) process.exitCode = 1;
else console.log(`Wandered for ${SECONDS} s on a desktop and a phone. Nothing broke.`);
