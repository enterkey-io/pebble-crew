# Enterkey testing standard (v1.0, Reese with Sloane, agreed 2026-11-24)

## What a valuable test is
A test earns a place only if all three are true:
1. It checks behavior a user or caller can observe (an API response, a stored record, a rendered page, an auth decision), not internals like private helpers, call counts or mock wiring.
2. It can fail. Someone has broken the code it protects and watched it go red.
3. Nothing else already catches the same break. If two tests go red on exactly the same mutations, one goes.

Priority order for what to protect: auth and permission boundaries, data loss or corruption, money and external side effects, then core user flows, then everything else.

## What to cut
- Tests that can't fail: assert on a mock's own return value, `expect(true)`, snapshot of a constant, no assertion at all, assertions inside a branch that never runs, try/catch that swallows the failure.
- Duplicates: the same behavior checked at unit, worker and e2e level. Keep the cheapest layer that still exercises the real boundary; e2e only for flows that need a browser to prove (navigation, auth redirect, one golden path per product).
- Tests of the framework or a library rather than our code.
- Tests pinned to implementation (exact SQL strings, internal function names, CSS class lists) unless that detail is the contract.
- Skipped and leftover tests: lint refuses `.only`, `.fixme`, `.todo`, `.fails` and a skipped test ([the rule](scripts/lint/every-test-runs.mjs)). `test.skip(condition, reason)` stays, for a test that applies to one kind of device.
- Tests that read product source as text: lint refuses a test that opens application `.ts`, `.tsx`, `.js` or `.py` files and searches their words ([the rule](scripts/lint/no-source-text-in-tests.mjs)). Import and run the code, or drive it in a browser. Catalog membership and owner sockets are checked by `scripts/check-runtime-contracts.mjs`.
- Flaky tests: fix within a week or delete. A test that sometimes fails teaches people to ignore red.

## How a Herdr test agent proves a test can fail
For every new or changed test (existing untouched tests are covered by audits, not this rule), before the PR is called ready:
1. Name the behavior and the line(s) of product code that implement it.
2. Break that code on purpose: invert the condition, drop the auth check, return early, off-by-one, remove the write. One mutation per run.
3. Run only that test file. It must go red with a failure message that points at the behavior.
4. Revert, run again, it goes green.
5. Put one line per test in the PR body: `test name, mutation applied, red output (first line), green after revert`.
No red evidence, no new test. Mutations stay local and are never committed.

## What CI runs on every PR
- `npm run check`, the same command to run locally: types, lint, format, the UI standards contracts (`check:ui`), the guard audit, every unit and plugin test, and the production builds, all at the same time ([scripts/check/stages.mjs](scripts/check/stages.mjs)). Keep it under two minutes. Changed-path test selection is considered only past that, because it lets a PR go green after breaking code two folders over.
- On code changes, also the core flows (`test/core-flows`, on a phone and a desktop, against the real owner app and Hermes with a fake model), the owner-worker test, the browser smoke and the dependency audit. Docs-only pull requests skip those four. The core flows stay the few the app can't be without; anything narrower belongs in a cheaper suite.
- The UI decision record, in `ui-standards.yml`.
- Secret scan of the tracked tree with gitleaks 8.30.1. Content digests and the RFC 6455 sample WebSocket nonce are allowlisted in `.gitleaks.toml`.
- One e2e smoke per product: the sign-in gate plus one core write path (create a project or task and see it show up). The full e2e suite runs nightly or before a release on the Mac mini (self-hosted runner or Herdr cron, Alina's call), never as a scheduled GitHub Action.
- Cancel superseded runs. No full re-run on main after merge: the PR run already tested that code, as long as the branch is up to date with main when it merges (require that, or the PR run tested a different tree). There is no deploy workflow. The on-demand Release gate workflow verifies the exact package a deploy installs (see docs/UPDATES.md); it never deploys. Release publishing stays a maintainer action.
- A same-repository pull request squash-merges once `check`, `secret scan`, and `UI decision record` are green, the pull request is not a draft, it targets the default branch, it is up to date, and it is not labeled `hold`. One that changes sign-in (`scripts/approval/paths.mjs`) also waits for Elliott: once he says yes, add the line `Elliott approved <full commit>: <link to his message>` to its description. A later push needs a new line. Fork pull requests stay open. The auto-merge workflow on the default branch is the one that merges, so this starts after that workflow is on the default branch.

## Every user action
`npm run actions` lists the actions the app offers by the name a person sees, with the screens they are on and the browser tests that name them. It reads every file the app loads from `main.tsx`, shared components included, and takes each file whole. `check:actions` refuses a new name that no browser test uses: add the test in the same pull request. `scripts/actions/untested.json` holds the names that had none when the check began. Only take names off it. The check compares names, so it can't tell two buttons called Delete apart, or whether a test checks what the action did. That stays with the reviewer.

## Random exploring
`npm run explore` wanders the real app at random for two minutes, on a desktop and a phone, against a disposable owner and a fake model. It reports the first place a rule of [test/explore/spec.ts](test/explore/spec.ts) broke: an error, a broken text such as `undefined`, or a control cut off in a dialog. It never runs against the live app and never blocks a merge. Run it before a release and after a large change to the interface, and turn what it finds into an ordinary test with the fix.

## Ongoing
- Reese audits each product's suites periodically and flags junk tests to the PM and Sloane.
- When a bug reaches main or production that a test should have caught, Reese names the missing test and the mutation that would have shown it, and the PM's Herdr agent adds it with red evidence.
