# Review guide

How to judge a pull request you didn't write. Read [AGENTS.md](AGENTS.md),
[TESTING.md](TESTING.md) and [Pull requests](docs/PULL_REQUESTS.md) first. This file says what to
flag and how hard. Every finding names the file, the line and what goes wrong for a real user.

## Blocking

- A way to sign in, pair a device, or reach the bridge or an owner's data without the owner's
  permission.
- Secrets, tokens, owner names, messages or real screenshots in code, logs, fixtures or the
  description. This repository is public.
- An install or update step that runs a model or changes a persona.
- Lost or duplicated owner data: messages, profiles, layouts, tasks, or an upgrade that can't read
  what the last release wrote.
- A test skipped, deleted or loosened, or an exception list made longer, to get green.
- A test that uses a real Hermes home, account, key or paid provider.
- More than one issue in the pull request.
- A bug fix that leaves another copy of the mistake, or adds no rule against it when a tool could see
  it.
- A visible change with no recording of it on a phone and on a desktop.

## Serious

Fixed before merge.

- A behavior change with no test that fails on the old behavior, or a new test with no red evidence.
- A feature bolted on beside a module that already does the job, or a screen styled around the
  design system instead of from it.
- A comment that tells the bug's story, repeats the code or keeps old code.
- A layout problem fixed on one page when the shared component has it.

## Elliott's approval

Say when a change alters who can sign in or takes a payment, above all when
`npm run check:approval` misses it. The author keeps it a draft until he says yes.

## Don't flag

- Formatting and lint, which the tools handle.
- Taste no rule here names.
- Problems older than the pull request, unless it makes them worse. Report those separately.
