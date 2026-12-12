---
name: verify
description: Drive the actual Pebble Crew web app through its production browser and native-owner checks. Use when verifying UI, profile, chat, connection, or install changes in this repository.
---

# Verify Pebble Crew

This is the Cursor discovery entry for the maintained recipe. Read and follow [the canonical skill](../../../.agents/skills/verify/SKILL.md) before driving the app. The feature map is [features/README.md](../../../.agents/skills/verify/features/README.md). Do not keep a second procedure here.

## Launch

From the repository root, run `npm run check`. If dependencies are absent, use the Node version in `.nvmrc` and run `npm ci --ignore-scripts` first.

If Playwright browsers are absent, run `npx playwright install chromium webkit`. The browser runners launch and stop their own loopback static server. Use `CI=1`. Desktop uses 8093 and mobile uses 8097. Run them sequentially. Production assets come from `apps/web/dist`.

Doctor, drive, evidence, and cleanup steps are in the canonical skill. Follow them, including settled desktop and phone screenshots and the native-owner gate when a profile, avatar, setup, or chat contract changes.
