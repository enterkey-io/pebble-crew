import { expect, test } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

// Phone suites re-import chat-workspace specs. Unlike the chat config, the phone
// config keeps service workers on (PWA tests need them), and on WebKit a service
// worker answers requests before page/context routes see them, so a re-imported
// fixture-backed spec must keep the worker out itself.
const keepsWorkerOut = /serviceWorkers:\s*'block'|navigator,\s*'serviceWorker'/;

test('chat-workspace specs re-run on phones keep the service worker out', () => {
  const shared = new Set();
  for (const name of readdirSync('test/mobile')) {
    if (!name.endsWith('.ts')) continue;
    const source = readFileSync(`test/mobile/${name}`, 'utf8');
    for (const match of source.matchAll(/['"]\.\.\/chat-workspace\/([\w-]+\.spec)['"]/g))
      shared.add(`test/chat-workspace/${match[1]}.ts`);
  }
  expect(shared.size).toBeGreaterThan(0);
  const missing = [...shared].filter((path) => !keepsWorkerOut.test(readFileSync(path, 'utf8')));
  expect(missing).toEqual([]);
});
