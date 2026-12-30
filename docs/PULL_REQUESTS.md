# Pull requests

How a change reaches `main` and the live app. This applies to every agent. Nobody asks Elliott to
review, merge or deploy. He is asked for one thing: his approval of a change to sign-in or payments.

## Shipping a change

1. Branch from the latest `main`. One issue, one focused pull request; an unrelated fix gets its
   own.
2. Run the checks in [TESTING.md](../TESTING.md). A change to the interface also follows the
   [UI standards](UI_STANDARDS.md).
3. Open the pull request as a **draft**. Say what changed, why, and how it was tested, with the red
   evidence for each new test.
4. Get a review from an agent that didn't write the change, with only the code and the rules. It
   judges by [REVIEW.md](../REVIEW.md). Fix every blocking and serious finding, then have it
   reviewed again.
5. For a change to what a person sees or does, link its [recording](#no-recording-no-merge).
6. Mark it ready. It squash-merges by itself once the checks are green, unless it waits for
   [approval](#what-waits-for-elliott). One that conflicts with `main` or is behind it stays open:
   merge `main` into it and push.

The `hold` label keeps a pull request open whatever its checks say. After removing it, edit the
description to start the merge again.

## What waits for Elliott

A change to who can sign in, or to payments once there are any. `npm run check:approval` decides
from the list in [scripts/approval/paths.mjs](../scripts/approval/paths.mjs), and the reviewer also
stops a change elsewhere that alters who gets in, such as a workflow, a `better-auth` or `jose`
update, or a new route. The merge only knows the list, so keep a change the reviewer stopped a draft
until he says yes.

Ask him once, after review and checks pass, saying in plain words what changes for him. Only his own
message or tap counts, never another agent's word for it. Then add this line to the description:

    Elliott approved <full commit>: <link to his message>

It covers that commit. After a push that only fixes what he approved, update the line. If the change
now does something he wasn't told about, ask again.

Keep the list to the code that lets someone in. Try an addition on past changes first: a list that
stops ordinary work is as bad as none.

## No recording, no merge

A change to what a person sees or does needs a video of the changed screen working on a phone and on
a desktop. The reviewer watches it as the user would, on the task the user would be doing. A refactor
that changes nothing on screen says so instead.

Recordings use made-up data. They stay in the project's files, in `pebble-crew/recordings/`, and the
description names the file. `npm run check:browser` records the core flows on both devices into
`test-results/recordings/`. A change they don't show needs its own recording. This repository is public, so never upload one here or anywhere else.

## Never the same bug twice

A bug fix does all of this in one pull request:

- A test that fails without the fix.
- Every other copy of the same mistake, across the repository, fixed too.
- A rule that refuses it from now on, in ESLint or a `check:ui` contract. When no tool can see the
  mistake, a browser test holds it, and the description says so.
- No comment that tells the bug's story, repeats the code or keeps old code.

## Nothing real in a test

Made-up accounts, disposable Hermes homes and the local fake model, always. No live key, owner data
or paid provider.

## Never weaken a check

No skipped or deleted test, loosened gate, longer exception list or raised limit to get a change
through.

## Going live

Merged is not live. Merged changes go out together in a numbered [release](RELEASING.md) once its
[release gate](UPDATES.md) passes. On crew.enterkey.ai releases only move forward: a problem on the live app is fixed with a new
release, never a rollback.
