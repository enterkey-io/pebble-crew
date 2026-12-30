// Actual released-package/CLI/supervision acceptance in disposable local infrastructure.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer as netServer } from 'node:net';
import { createServer as tlsServer } from 'node:https';
import { request } from 'node:http';
import { chromium, expect as baseExpect } from '@playwright/test';
import { trusting } from './fixture/disposable-browser.ts';
const expect = baseExpect.configure({ timeout: 90000 });
const directory = await mkdtemp(join(tmpdir(), 'workspace-plugin-installed-'));
const source = process.env.HERMES_NATIVE_ROOT ?? '/private/tmp/hermes-af0-source';
const python = process.env.HERMES_NATIVE_PYTHON ?? '/private/tmp/hermes-af0-py314/bin/python';
const checks = {};
const handshakeObservations = [];
let front,
  child,
  browser,
  page,
  diagnostic = '',
  browserHandshake,
  connects = 0,
  eventStreams = 0,
  handshakeReadErrors = 0;
async function freePort() {
  const server = netServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  await new Promise((r) => server.close(r));
  return port;
}
async function until(read, accept, message, timeout = 120000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (child?.exitCode !== null && child?.exitCode !== undefined)
      throw new Error(diagnostic.slice(-4000));
    try {
      const value = await read();
      if (accept(value)) return value;
    } catch (error) {
      if (error.message.includes('Installed CLI action failed')) throw error;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(message);
}
try {
  const [webPort, bridgePort] = await Promise.all([freePort(), freePort()]);
  const key = join(directory, 'key.pem'),
    cert = join(directory, 'cert.pem');
  const caKey = join(directory, 'ca-key.pem'),
    ca = join(directory, 'ca.pem'),
    csr = join(directory, 'leaf.csr');
  const extensions = join(directory, 'leaf-extensions.txt');
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      caKey,
      '-out',
      ca,
      '-days',
      '1',
      '-subj',
      '/CN=Disposable workspace test CA',
      '-addext',
      'basicConstraints=critical,CA:TRUE',
      '-addext',
      'keyUsage=critical,keyCertSign,cRLSign',
    ],
    { stdio: 'ignore' },
  );
  execFileSync(
    'openssl',
    [
      'req',
      '-new',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      key,
      '-out',
      csr,
      '-subj',
      '/CN=localhost',
    ],
    { stdio: 'ignore' },
  );
  await writeFile(
    extensions,
    'subjectAltName=IP:127.0.0.1\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n',
  );
  execFileSync(
    'openssl',
    [
      'x509',
      '-req',
      '-in',
      csr,
      '-CA',
      ca,
      '-CAkey',
      caKey,
      '-CAcreateserial',
      '-out',
      cert,
      '-days',
      '1',
      '-extfile',
      extensions,
    ],
    { stdio: 'ignore' },
  );
  front = tlsServer(
    { key: await readFile(key), cert: await readFile(cert) },
    (incoming, outgoing) => {
      const upstream = request(
        {
          hostname: '127.0.0.1',
          port: webPort,
          path: incoming.url,
          method: incoming.method,
          headers: incoming.headers,
        },
        (response) => {
          const path = new URL(incoming.url, 'https://fixture.invalid').pathname;
          if (path === '/v1/connect' && handshakeObservations.length < 8)
            handshakeObservations.push({
              method: incoming.method,
              status: response.statusCode,
              browserFetch: incoming.headers['sec-fetch-site'] ?? 'none',
              encoding: response.headers['content-encoding'] ?? 'identity',
            });
          if (incoming.headers['sec-fetch-site'] === 'same-origin' && response.statusCode === 200) {
            if (path === '/v1/connect' && incoming.method === 'POST') {
              const sequence = ++connects;
              if (sequence === 1) console.log('Browser handshake observed at HTTPS proxy.');
              const chunks = [];
              response.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
              response.once('end', () => {
                try {
                  const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                  if (!browserHandshake || sequence > browserHandshake.sequence) {
                    browserHandshake = {
                      sequence,
                      recovery: result.capabilities?.connection_recovery === 1,
                    };
                  }
                } catch {
                  handshakeReadErrors++;
                }
              });
            }
            if (path === '/v1/events') eventStreams++;
          }
          outgoing.writeHead(response.statusCode, response.headers);
          outgoing.flushHeaders();
          response.on('error', () => outgoing.end());
          outgoing.on('close', () => response.destroy());
          response.pipe(outgoing);
        },
      );
      upstream.on('error', () => {
        if (!outgoing.headersSent) outgoing.writeHead(502);
        outgoing.end();
      });
      outgoing.on('close', () => upstream.destroy());
      incoming.pipe(upstream);
    },
  );
  await new Promise((r) => front.listen(0, '127.0.0.1', r));
  const origin = `https://127.0.0.1:${front.address().port}`;
  child = spawn(
    python,
    [
      'scripts/fixture/plugin_install_server.py',
      '--directory',
      directory,
      '--source',
      source,
      '--node',
      process.execPath,
      '--origin',
      origin,
      '--web-port',
      String(webPort),
      '--bridge-port',
      String(bridgePort),
      '--cert',
      ca,
      ...(process.env.WORKSPACE_PLUGIN_ARCHIVE
        ? ['--archive', process.env.WORKSPACE_PLUGIN_ARCHIVE]
        : []),
      ...(process.env.WORKSPACE_PREVIOUS_ARCHIVE
        ? ['--previous-archive', process.env.WORKSPACE_PREVIOUS_ARCHIVE]
        : []),
    ],
    { env: { ...process.env, PYTHONPATH: source }, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout.on('data', (x) => (diagnostic += x));
  child.stderr.on('data', (x) => (diagnostic += x));
  const fixture = await until(
    async () => JSON.parse(await readFile(join(directory, 'ready.json'), 'utf8')),
    Boolean,
    'Installed plugin did not become ready',
    240000,
  );
  const state = fixture.state;
  // Upgrade steps can outlast fetch's fixed 300 s header timeout on a loaded host;
  // the fixture bounds each native command itself.
  function control(action) {
    return new Promise((resolve, reject) => {
      const call = request(
        { host: '127.0.0.1', port: fixture.control_port, path: `/${action}`, method: 'POST' },
        (response) => {
          let body = '';
          response.setEncoding('utf8');
          response.on('data', (chunk) => (body += chunk));
          response.on('end', () => {
            if (response.statusCode !== 200) reject(new Error(body));
            else resolve(JSON.parse(body));
          });
          response.on('error', reject);
        },
      );
      call.on('error', reject);
      call.end();
    });
  }
  const publicVerified = await control('verify');
  checks.public_https_stream_ready_and_heartbeat = publicVerified.ready;
  const { launchOptions, contextOptions } = trusting(cert);
  browser = await chromium.launch(launchOptions);
  const context = await browser.newContext({ ...contextOptions, colorScheme: 'dark' });
  page = await context.newPage();
  const origins = new Set(),
    errors = [];
  let recoverableOwner = false;
  const traffic = [];
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    const method = response.request().method();
    if (path.startsWith('/v1/')) {
      traffic.push({ path, method, status: response.status() });
      if (traffic.length > 128) traffic.shift();
    }
  });
  page.on('request', (r) => origins.add(new URL(r.url()).origin));
  page.on('pageerror', (e) => errors.push(e.message));
  const setupLink = (await readFile(join(state, 'setup-link.txt'), 'utf8')).trim();
  const appearanceAsset = await page.request.get(new URL('/appearance-init.js', origin).href);
  checks.theme_startup_asset_is_packaged =
    appearanceAsset.status() === 200 &&
    appearanceAsset.headers()['content-type']?.includes('javascript') === true;
  expect(checks.theme_startup_asset_is_packaged).toBe(true);
  await page.goto(setupLink);
  const pwaAssets = [
    '/manifest.webmanifest',
    '/service-worker.js',
    '/offline.html',
    '/offline.css',
    '/icons/pebble-180.png',
    '/icons/pebble-192.png',
    '/icons/pebble-512.png',
  ];
  for (const path of pwaAssets) {
    const asset = await page.request.get(new URL(path, origin).href);
    expect(asset.ok()).toBe(true);
  }
  checks.packaged_pwa_assets_available = true;
  await expect(page.getByRole('heading', { name: 'Create your login' })).toBeVisible();
  await page.screenshot({ path: 'artifacts/plugin-login.png' });
  checks.setup_link_fragment_removed = new URL(page.url()).hash === '';
  checks.no_setup_code_or_connection_form =
    (await page.getByLabel('Private setup code').count()) === 0 &&
    (await page.getByRole('button', { name: 'Connect my Hermes', exact: true }).count()) === 0;
  await page.getByLabel('Username', { exact: true }).fill('owner');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-plugin-password-123');
  await page.getByLabel('Confirm password').fill('synthetic-plugin-password-123');
  await page.getByRole('button', { name: 'Create login', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: /Customize .+|Your existing Hermes agent/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Animated', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Iris', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('checkbox', { name: 'Send an introduction' }).uncheck();
  await page.getByLabel('Handle', { exact: true }).fill('aurora');
  await page.getByRole('button', { name: 'Snow', exact: true }).click();
  await page.getByRole('button', { name: 'Start chatting', exact: true }).click();
  const proactive = page.getByRole('dialog', { name: 'Proactive help', exact: true });
  await proactive.getByRole('button', { name: 'Not now', exact: true }).click();
  await expect(proactive).toHaveCount(0);
  const message = page.getByLabel('Message', { exact: true });
  await expect(message).toBeEnabled();
  await expect.poll(() => browserHandshake?.sequence ?? 0).toBeGreaterThan(0);
  recoverableOwner = browserHandshake.recovery;
  // The picker belongs to the candidate's web app; the pinned previous release
  // predates it, so an upgrade journey checks it once the candidate is served.
  async function assertCandidateModelPicker() {
    await message.fill('/');
    await expect(page.getByRole('option').filter({ hasText: '/model' }).first()).toBeVisible();
    await message.fill('/model');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    const modelPicker = page.getByRole('dialog', { name: 'Choose a model', exact: true });
    await expect(modelPicker).toContainText('Current: fixture-model');
    await expect(modelPicker.getByRole('option', { name: 'fixture', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modelPicker).toHaveCount(0);
    checks.native_slash_catalog_and_model_picker_are_packaged = true;
  }
  if (!process.env.WORKSPACE_PREVIOUS_ARCHIVE) await assertCandidateModelPicker();
  await message.fill('Synthetic installed plugin round trip');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByText('Native fixture reply', { exact: true }).last()).toBeVisible();
  checks.actual_native_bot_mode_round_trip = true;
  await page.getByLabel('Choose attachments').setInputFiles({
    name: 'private-fixture.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Synthetic private staging probe'),
  });
  await expect(page.locator('.attachment-chips')).toContainText('private-fixture.txt');
  await expect(page.locator('.attachment-chips [data-status=ready]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Remove private-fixture.txt', exact: true }).click();
  await expect(page.locator('.attachment-chips')).toHaveCount(0);
  checks.actual_combined_authenticated_upload_and_remove = true;
  await page.getByRole('button', { name: 'Your account', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Your photo', exact: true })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: 'Account', exact: true }).click();
  const accountSettings = page.getByRole('region', { name: 'Settings', exact: true });
  await expect(accountSettings.getByRole('tab', { name: 'Account', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const raster = await page.request.get(origin + '/icons/pebble-192.png');
  await accountSettings.getByLabel('Your photo', { exact: true }).setInputFiles({
    name: 'synthetic-account.png',
    mimeType: 'image/png',
    buffer: await raster.body(),
  });
  await expect(
    accountSettings.getByRole('button', { name: 'Change photo', exact: true }),
  ).toBeEnabled();
  const accountImage = await accountSettings.locator('img').getAttribute('src');
  expect(accountImage).toMatch(/^data:image\/png;base64,/);
  await expect
    .poll(() => accountSettings.locator('img').evaluate((img) => img.naturalWidth))
    .toBe(192);
  await accountSettings.getByRole('button', { name: 'Close Settings', exact: true }).click();
  checks.actual_combined_account_photo_upload = true;
  console.log('Installed package: first use and native Bot Mode reply passed.');
  console.log('Synthetic model audit after first turn:', await control('audit'));
  const cookie = (await context.cookies()).find((c) => c.name.includes('session_token'));
  checks.secure_httponly_strict_owner_session =
    !!cookie?.secure && !!cookie?.httpOnly && cookie?.sameSite === 'Strict';
  const record = () => readFile(join(state, 'service.json'), 'utf8').then(JSON.parse);
  async function exerciseRestarts(candidate) {
    for (const kind of ['owner', 'native', 'bridge', 'manager']) {
      console.log(candidate ? 'Checking candidate restart:' : 'Checking baseline restart:', kind);
      const before = await record();
      const beforeConnects = connects;
      const beforeStreams = eventStreams;
      await message.fill(`Unsent draft through ${kind} restart`);
      await control('fault/' + kind);
      await until(
        record,
        (next) => {
          const role = kind === 'native' ? 'bridge' : kind;
          return kind === 'manager'
            ? next.pid !== before.pid
            : typeof next.children[role] === 'number' &&
                next.children[role] !== before.children[role];
        },
        'Supervisor did not replace the failed ' + kind,
      );
      if (recoverableOwner && kind === 'owner') {
        const after = await record();
        expect(after.children.bridge).toBe(before.children.bridge);
        await expect.poll(() => eventStreams).toBeGreaterThan(beforeStreams);
        expect(connects, JSON.stringify(traffic)).toBe(beforeConnects);
      } else await expect.poll(() => connects).toBeGreaterThan(beforeConnects);
      await expect(message).toBeEnabled();
      await expect(message).toHaveValue(`Unsent draft through ${kind} restart`);
      await expect(
        page.getByRole('button', { name: 'Connect my Hermes', exact: true }),
      ).toHaveCount(0);
      checks[
        (candidate ? '' : 'baseline_') + kind + '_crash_recovers_without_pairing_and_keeps_draft'
      ] = true;
      console.log(
        candidate ? 'Candidate crash recovery passed:' : 'Baseline crash recovery passed:',
        kind,
      );
    }
  }
  await exerciseRestarts(!process.env.WORKSPACE_PREVIOUS_ARCHIVE);
  if (process.env.WORKSPACE_PREVIOUS_ARCHIVE) {
    await control('contract-upgrade');
    const beforeReload = connects;
    await page.reload();
    await expect.poll(() => browserHandshake?.sequence ?? 0).toBeGreaterThan(beforeReload);
    expect(browserHandshake.recovery).toBe(true);
    recoverableOwner = true;
    await expect(message).toBeEnabled();
    await expect(page.getByText('Native fixture reply', { exact: true }).last()).toBeVisible();
    const metadata = await page.request.get(origin + '/version.json');
    expect((await metadata.json()).tag).toBe(
      JSON.parse(await readFile('release.json', 'utf8')).tag,
    );
    checks.actual_previous_release_upgrade_serves_candidate_version = true;
    checks.actual_previous_release_upgrade_preserves_login_and_native_history = true;
    await expect(page.locator('.pc-rail-footer .personal-avatar img')).toHaveAttribute(
      'src',
      accountImage,
    );
    checks.actual_previous_release_upgrade_preserves_account_photo = true;
    await assertCandidateModelPicker();
    console.log('Actual previous-release to candidate host-first upgrade passed.');
    await exerciseRestarts(true);
  }
  await page.getByRole('button', { name: 'Your account', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Settings', exact: true }).click();
  await page.getByLabel('App title', { exact: true }).fill('Synthetic Team');
  await page.getByLabel('App title', { exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Close Settings', exact: true }).click();
  await expect(page.locator('.pc-wordmark')).toHaveText('Synthetic Team');
  await page.reload();
  await expect(message).toBeEnabled();
  await expect(page.locator('.pc-wordmark')).toHaveText('Synthetic Team');
  await page.screenshot({ path: 'artifacts/plugin-shared-title.png' });
  checks.shared_app_title_persists_in_installed_owner = true;
  expect((await control('audit')).count).toBe(1);
  await message.fill('nativeprogress: check the website project');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.locator('.pc-activity-lane [role="status"]')).toHaveText(
    'Checking the website project',
  );
  await expect(page.getByText('Native progress reply', { exact: true }).last()).toBeVisible();
  await expect(page.locator('.pc-activity-lane [role="status"]')).toHaveText('');
  expect((await control('audit')).count).toBe(4);
  checks.native_public_progress_tool_is_discoverable_and_streams_to_its_conversation = true;
  // A native client redeems once, then proves the actual packaged Hermes handshake.
  // Owner cookies authorize invitation management, never bridge access.
  async function ownerDevice(path, data) {
    const response = await page.request.post(origin + path, { headers: { Origin: origin }, data });
    expect(response.ok()).toBe(true);
    return response.json();
  }
  const invitation = await ownerDevice('/api/devices/invitation', {});
  const enrollment = {
    invitation: new URLSearchParams(new URL(invitation.link).hash.slice(1)).get('invitation'),
    id: crypto.randomUUID(),
    credential: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'),
    name: 'Acceptance Mac',
  };
  const nativeContext = await browser.newContext(contextOptions);
  async function nativePost(path, data, ticket) {
    return nativeContext.request.post(origin + path, {
      headers: { Origin: origin, ...(ticket ? { Authorization: 'Bearer ' + ticket } : {}) },
      data,
    });
  }
  expect((await nativePost('/api/devices/redeem', enrollment)).status()).toBe(201);
  expect((await nativePost('/api/devices/redeem', enrollment)).status()).toBe(201);
  expect((await ownerDevice('/api/devices/invitation/status', { id: invitation.id })).state).toBe(
    'connecting',
  );
  const ticketResponse = await nativePost('/api/devices/ticket', {}, enrollment.credential);
  expect(ticketResponse.status()).toBe(200);
  const nativeTicket = (await ticketResponse.json()).ticket;
  expect((await ownerDevice('/api/devices/invitation/status', { id: invitation.id })).state).toBe(
    'connecting',
  );
  const connectedResponse = await nativePost('/v1/connect', {}, nativeTicket);
  expect(connectedResponse.status()).toBe(200);
  const nativeConnection = (await connectedResponse.json()).connection;
  expect(typeof nativeConnection).toBe('string');
  expect((await ownerDevice('/api/devices/invitation/status', { id: invitation.id })).state).toBe(
    'connected',
  );
  checks.device_enrollment_waits_for_real_native_handshake = true;
  await message.fill('Unsent native owner draft\nkept after refreshing');
  await page.reload();
  await expect(message).toBeEnabled();
  await expect(message).toHaveValue('Unsent native owner draft\nkept after refreshing');
  checks.owner_draft_survives_full_page_reload = true;
  await message.fill('');
  await control('update');
  await expect(message).toBeEnabled();
  await page.reload();
  await expect(message).toBeEnabled();
  await expect(page.getByText('Native fixture reply', { exact: true }).last()).toBeVisible();
  checks.update_preserves_login_and_native_history = true;
  await expect(page.locator('.pc-rail-footer .personal-avatar img')).toHaveAttribute(
    'src',
    accountImage,
  );
  checks.update_preserves_account_photo = true;
  await control('rollback');
  await page.reload();
  await expect(message).toBeEnabled();
  checks.rollback_preserves_login = true;
  await expect(page.locator('.pc-rail-footer .personal-avatar img')).toHaveAttribute(
    'src',
    accountImage,
  );
  checks.rollback_preserves_account_photo = true;
  const renewedTicketResponse = await nativePost('/api/devices/ticket', {}, enrollment.credential);
  expect(renewedTicketResponse.status()).toBe(200);
  const renewedTicket = (await renewedTicketResponse.json()).ticket;
  expect((await nativePost('/v1/connect', {}, renewedTicket)).status()).toBe(200);
  checks.native_device_grant_survives_update_restart_and_rollback = true;
  await ownerDevice('/api/devices/revoke', { id: enrollment.id });
  expect((await nativePost('/api/devices/ticket', {}, enrollment.credential)).status()).toBe(401);
  expect((await nativePost('/v1/connect', {}, renewedTicket)).status()).toBe(401);
  checks.native_device_revocation_rejects_issued_tickets = true;
  await nativeContext.close();
  console.log('Installed update and explicit rollback passed; testing failed activation.');
  await control('failed-update');
  await page.reload();
  await expect(message).toBeEnabled();
  await expect(page.getByText('Native fixture reply', { exact: true }).last()).toBeVisible();
  checks.failed_activation_rolls_back_with_login_and_history = true;
  await expect(page.locator('.pc-rail-footer .personal-avatar img')).toHaveAttribute(
    'src',
    accountImage,
  );
  checks.failed_activation_preserves_account_photo = true;
  console.log('Synthetic model audit after recovery:', await control('audit'));
  const denied = await page.request.post(origin + '/v1/rpc', {
    headers: { Origin: 'https://unapproved.example' },
    data: { operation: 'bots.list', params: {} },
  });
  checks.unapproved_origin_denied = denied.status() === 403;
  const noAuth = await page.request.post(origin + '/v1/connect', { headers: { Origin: origin } });
  checks.owner_cookie_is_not_forwarded_as_bridge_auth = noAuth.status() === 401;
  checks.browser_uses_one_origin = origins.size === 1 && origins.has(origin);
  checks.no_page_errors = errors.length === 0;
  await browser.close();
  browser = undefined;
  await writeFile(join(directory, 'stop'), 'done');
  await new Promise((r) => child.once('exit', r));
  const installation = JSON.parse(
    await readFile(join(directory, 'installation-results.json'), 'utf8'),
  );
  const result = {
    application_revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    source_revision: execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim(),
    fixture_only: true,
    deterministic_local_model: true,
    package_sha256: installation.package_sha256,
    synthetic_model_turns: installation.synthetic_model_turns,
    installation: installation.checks,
    browser: checks,
    passed: Object.values({ ...installation.checks, ...checks }).every(Boolean),
  };
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  console.error('Completed checks:', checks);
  console.error('HTTPS transport evidence:', {
    connects,
    eventStreams,
    handshakeReadErrors,
    handshakeObservations,
  });
  if (page) {
    console.error('Visible headings:', await page.locator('h1').allTextContents());
    await page
      .screenshot({ path: 'artifacts/installed-plugin-failure.png' })
      .catch(() => undefined);
    console.error('Synthetic page state:', (await page.locator('main').innerText()).slice(-2000));
  }
  console.error(diagnostic.slice(-4000));
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (child && child.exitCode === null) {
    await writeFile(join(directory, 'stop'), 'stop');
    await Promise.race([
      new Promise((r) => child.once('exit', r)),
      new Promise((r) => setTimeout(r, 22000)),
    ]);
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  front?.closeAllConnections();
  if (front?.listening) await new Promise((r) => front.close(r));
  await rm(directory, { recursive: true, force: true });
}
