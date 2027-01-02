import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const catalog = JSON.parse(readFileSync('plugins/bot-web/protocol-catalog.json', 'utf8'));
const errors = [];

function sources(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

const appFiles = [...sources('apps/web/src'), 'packages/hermes-client/src/workspace-domain.ts'];
const called = new Set(
  appFiles.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/\.invoke\(\s*['"]([a-z][a-z_.]+)['"]/g)].map(
      (match) => match[1],
    ),
  ),
);
if (called.size <= 30) errors.push('The production app must call the bridge catalog.');
for (const name of called)
  if (!Object.hasOwn(catalog.operations, name))
    errors.push(`${name} is missing from the bridge protocol catalog.`);

const headers = readFileSync('apps/web/public/_headers', 'utf8').match(
  /Content-Security-Policy: (.*)/,
);
if (!headers) errors.push('The owner app must publish a Content-Security-Policy.');
else {
  const policy = headers[1].replace(
    "connect-src 'self' https: wss:",
    "connect-src 'self' wss://crew.example.test wss://api.elevenlabs.io wss://api.x.ai",
  );
  const connect = policy.match(/connect-src ([^;]*)/)[1].split(' ');
  const sockets = sources('apps/web/src').flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/['"`](wss:\/\/[a-z0-9.-]+)/g)].map(
      (match) => match[1],
    ),
  );
  if (sockets.length <= 1) errors.push('The app must open its voice provider sockets.');
  for (const socket of sockets)
    if (!connect.includes(socket))
      errors.push(`${socket} is missing from the owner content security policy.`);
}

const plugin = 'plugins/bot-web';
const nativeCall = (method) => new RegExp(`\\.call\\(\\s*['"]${method.replaceAll('.', '\\.')}['"]`);
let creations = 0;
for (const entry of readdirSync(plugin, { recursive: true }).filter((name) => /\.py$/.test(name))) {
  const code = readFileSync(join(plugin, entry), 'utf8').replace(/^\s*#.*$/gm, '');
  for (const block of code.split(/^(?=(?:async )?def |class )/m)) {
    const created = block.search(nativeCall('profiles.create'));
    if (created < 0) continue;
    creations++;
    const ready = block.search(nativeCall('bot_web.runtime.ready'));
    if (ready < 0 || ready > created)
      errors.push(
        `${join(plugin, entry)} creates a profile before bot_web.runtime.ready. A failed download would leave it half made.`,
      );
  }
}
if (!creations) errors.push('The plugin must create profiles through a native call.');

if (errors.length) {
  errors.forEach((error) => console.error('Runtime contract: ' + error));
  process.exitCode = 1;
} else {
  console.log(
    'Runtime contracts passed: catalog operations, owner sockets and downloads before creation.',
  );
}
