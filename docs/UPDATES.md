# Agent-managed updates and recovery

Use published immutable upstream releases. Ordinary users do not need a fork; a
fork is appropriate only for maintained custom code.

Keep private state outside release/code directories: app settings/signing keys and
owner auth/session SQLite or D1, plus Hermes connection/trust/workspace state and
all native profiles/history/assets/credentials. Back these up privately before
maintenance. Never commit them to Git or include them in software packages.

Stage new artifacts/dependencies in a new release directory, verify checksums and
compatibility, run the relevant checks, and confirm native work is idle. Switch
only versioned app/plugin code and restart the supervised services. Do not rotate
issuer/audience/signing keys or overwrite connection config during routine updates.
After replacing the verified main integration, run `hermes bot-web update` first,
then `hermes bot-web sync-runtime --native-idle` to refresh enrolled profile copies
from the active release with private rollback backups. Restart the existing
supervised service and stopped profile processes, then verify the public route. A mismatched runtime
copy is an update problem, not permission to silently overwrite unrelated code.

Verify the actual HTTPS route and trust with `hermes bot-web probe`, check owner
login persists and the browser reconnects to its canonical chat. Roll back code and
compatible app/workspace schema state when necessary, preserving unrelated native
conversations and credentials. Do not claim rollback was tested simply because a
backup directory exists.

For Node login recovery, the operator runs the bundled owner CLI `recover --state
PRIVATE_STATE_DIRECTORY`, then privately delivers the new one-use proof. Existing
app sessions are revoked. Already minted Hermes tickets have a maximum five-minute
lifetime. Recovery keeps the installation's signing binding. Cloudflare recovery
requires account access and a reviewed D1 transaction, never a public reset link.

There is no unattended automatic update channel or release signing/provenance
claim yet. SHA256SUMS plus the release manifest verify the published package set;
keep production certification separate from development preview evidence.

0.5.0 adds optional presentation/read-cursor tables without changing the workspace
schema. Old code ignores them; keep them during rollback. Profile incarnation
witnesses and the separate `pebble-crew` native metadata namespace must survive
code-only updates. Pending 0.5 Delete/Hide requests are unsupported by older code;
never approve them after downgrade. Return to the matching release to review
them. A same-name profile restored by copying to a new directory receives a new
incarnation and does not inherit a destructive approval or retired public handle.

## Restart only what changed

A release has two parts: the owner web runtime (`web-runtime/`: app assets, owner
service, locked dependencies) and the Python integration that the bridge, the
manager and every enrolled profile load. The running manager compares the two
immutable release inventories when the active release changes:

- Only the web runtime changed: it replaces just the owner web service in place.
  The bridge, its warm native backend and every profile gateway keep running.
- Python changed, or the inventories cannot be read: the whole service restarts
  into the new release, as before.

Before stopping anything, `hermes bot-web plan-update --package <unpacked candidate>`
reports the same fields for a candidate that is not yet installed, read-only, plus
`gateway_restart_required`. When it is false, install the candidate and run `update`
with every profile gateway left running. When it is true, or the command refuses
(for example a candidate inventory the running code does not recognize), use the full
stop, update, sync and restart sequence.

`hermes bot-web update` and `rollback` report `changed_parts`,
`runtime_sync_required` (enrolled profiles whose runtime copy differs from the
active release) and `restart_required` (profiles whose running gateway may hold
other plugin code). A copy on disk that matches does not prove the process loaded
it: the default profile's copy is replaced in place. So whenever the release's
runtime code changed, every enrolled gateway is listed. When `restart_required` is
empty, leave profile processes running and skip `sync-runtime --native-idle`. When
it names profiles, stop those, synchronize, restart them and verify. When it says
`unknown`, inspect `runtime-status` before touching any profile.

## Runtime compatibility evidence

`hermes bot-web runtime-status` reads only owner-local disk state. It reports the
active host digest, package digest, enrolled-copy digests and declared runtime
contracts. It does not publish profile inventory through public version metadata.
Loaded runtime remains `unknown`; even matching disk digests do not establish
what an existing native process imported.
An enrolled native bot may have no integration runtime yet. Status reports
`not-installed`; synchronization can provision that absent copy. An existing
partial or unknown copy requires inspection and is never treated as absent.

Before maintenance, wait for native work to finish and stop profile processes.
`--native-idle` records the operator's confirmation, not observed process state.
For an update, activate the verified host first, then synchronize from the active
release. The `workspace-runtime-v2` host accepts existing `workspace-runtime-v1`
and exact pre-contract `b642cce` runtimes. In the reverse direction, a `v1` host
does not accept `v2` runtimes. Syncing the new package before host activation
therefore correctly refuses the preview.15 → preview.17 transition.
`--source-package` is an advanced option requiring mutual compatibility with the
active host; it is not the ordinary update sequence. Unknown fingerprints are
unverified, not diagnosed as incompatible. They require a tested migration before
activation; do not force a contract label onto custom or unknown runtime code.

Each synchronization saves a private receipt and per-profile backup. A failed
profile leaves earlier copies explicitly listed and never reports completion.
The root installation package is preserved so its web bundle remains usable.
After activation or rollback, restart stopped profile processes and verify the
public route. To restore enrolled runtime copies to the active rollback release,
run `hermes bot-web sync-runtime --native-idle` without `--source-package`.
Keep the receipt and backups until recovery is verified. Neither synchronization
nor a healthy bridge certifies the code loaded by independent native processes.

Before publishing a newly built combined package, set `HERMES_NATIVE_ROOT` and
`HERMES_NATIVE_PYTHON` to the isolated supported native test installation and run
`node scripts/verify-release.mjs`. It checks the existing final archive in a
disposable home and rejects failed acceptance or a changed archive digest. It
writes `artifacts/installed-package-acceptance.json`; it never publishes a release
or changes an owner's installation. CI runs the same command after packaging.
For a deploy, run the **Release gate** workflow on the commit to deploy
(`gh workflow run release-gate.yml --ref main`). It packages once, runs this
acceptance on that archive and uploads it as the `verified-release` artifact with
its manifest, checksums, evidence and `verified-source.json`. Download that
artifact (`gh run download <run> -n verified-release`), confirm the evidence says
`"passed": true` and its `package_sha256` matches the archive, and install those
bytes. Do not rebuild the package on the deploying machine.
The historical Python-runtime rollback check needs repository history containing
`b642ccef86511814223e9c4443fc48f639965b47`. It uses that exact Python payload with
the candidate's web assets and dependencies; it does not certify the old web UI.

The final-archive gate also installs the checksum-pinned public preview.15 package,
reproduces the refused sync-first order without writes, activates the new host
with old runtime copies, then synchronizes from the active release and restarts.
It verifies login, history, credentials and personas survive with no update model
turns. This is separate from same-contract update and rollback checks.

## 0.7.23: Hermes 0.23.5

0.7.23 supports Hermes 0.23.5 (`d3e37f7d`) and keeps 0.21.7 (`af0cd4df`). On
0.23.5 the bridge's native process runs Hermes's standalone `serve` backend on a
private loopback port instead of `tui_gateway.entry`, which now refuses a home
that a gateway owns. A gateway must already own each profile; bot-web never
starts or stops one, and the doctor and chats fail closed when none is running.
The per-launch backend token is generated by the bridge and passed only to its
own child through `HERMES_DASHBOARD_SESSION_TOKEN`; no service setting is needed.
Opening a Bot Chat first hands it to the owning gateway, so cron, peer and
platform deliveries reach it. Group-chat reads resolve the store Hermes routes
each room to (read-only). Plugin dependencies are ranges that admit both Hermes
cores' pins. Install, unpark, `hermes bot-web update`, `sync-runtime
--native-idle`, then restart, as for any update.

## 0.7.24: group chats across per-profile gateways

On Hermes 0.23.5 with one gateway per profile (Olares), a new group chat names each
selected pebble whose own gateway is running as an explicit room destination of the
owning default profile (`hosted_rooms.profiles: {name: absolute home}`, Hermes's
documented setting for a profile another local gateway owns). Owner-set entries are
never replaced, and a pebble whose gateway is stopped is refused before anything is
created. Existing rooms are unchanged. The install guide describes building the plugin
from the tagged source (no release downloads). `hermes bot-web verify --via URL` checks
the bridge through another address, read-only (see 0.7.25 for Olares pods). `hermes bot-web doctor` reports
the Hermes version from the install stamp or the fingerprinted build and lists enrolled
pebbles whose gateway is not running. `hermes bot-web update` refuses up front when
the Pebble Crew service is stopped.

## 0.7.25: verify inside an Olares pod, clean CLI refusals

Inside an Olares pod the bridge and owner web bind to pod loopback, so the pod IP,
tailnet address and ts.net name do not work for `verify --via`. `hermes bot-web
verify --via` with no URL now uses the configured owner web on loopback
(`http://127.0.0.1:<web_port>`), which relays `/v1` to the bridge. Expected refusals
from `update`, `verify` and an unsupported Hermes build (for example `update` while
the Pebble Crew service is stopped) now print one `bot-web:` line and exit 1 instead
of a traceback; unexpected failures still show their traceback.
