/**
 * Changes that merge only after Elliott approves them: the code that decides who gets in.
 * Pebble Crew takes no payments; a payment path is added here with its first commit.
 * An entry is a file, or a folder ending in "/".
 */
export const approvalPaths = [
  { path: 'apps/owner-node/main.ts', reason: 'sign-in' },
  { path: 'apps/owner-worker/', reason: 'sign-in' },
  { path: 'packages/hermes-client/src/pairing.ts', reason: 'sign-in' },
  { path: 'packages/owner-service/src/bridge-proxy.ts', reason: 'sign-in' },
  { path: 'packages/owner-service/src/devices.ts', reason: 'sign-in' },
  { path: 'packages/owner-service/src/node-store.ts', reason: 'sign-in' },
  { path: 'packages/owner-service/src/schema.sql', reason: 'sign-in' },
  { path: 'packages/owner-service/src/service.ts', reason: 'sign-in' },
  { path: 'plugins/bot-web/computer.py', reason: 'sign-in' },
  { path: 'plugins/bot-web/host_install.py', reason: 'sign-in' },
  { path: 'plugins/bot-web/host_service.py', reason: 'sign-in' },
  { path: 'plugins/bot-web/pairing.py', reason: 'sign-in' },
  { path: 'plugins/bot-web/screen_native.py', reason: 'sign-in' },
  { path: 'plugins/bot-web/server.py', reason: 'sign-in' },
  { path: 'plugins/bot-web/setup.py', reason: 'sign-in' },
  { path: 'plugins/bot-web/trust.py', reason: 'sign-in' },
  { path: 'scripts/provision-worker.mjs', reason: 'sign-in' },
  { path: '.github/workflows/auto-merge.yml', reason: 'this check' },
  { path: 'scripts/approval/', reason: 'this check' },
];

const matches = (path, file) => (path.endsWith('/') ? file.startsWith(path) : file === path);

/** The changed files that wait for approval, each with why. */
export function needsApproval(files) {
  return files.flatMap((file) => {
    const listed = approvalPaths.find(({ path }) => matches(path, file));
    return listed ? [{ file, reason: listed.reason }] : [];
  });
}
