# Pebble Crew implementation rules

This is a self-hosted interface to real Hermes Bot Mode. Keep owner data and
credentials on the owner's infrastructure. Install/update checks must not run
models or change owner personas. Use isolated synthetic homes and a local model
for native acceptance.

Every change follows [Pull requests](docs/PULL_REQUESTS.md): one issue each, reviewed by an agent that
didn't write it against [REVIEW.md](REVIEW.md), recorded when a screen changes, and merged by itself.
Only a change to sign-in or payments waits for Elliott.

On the owner's host, this project's lead also follows the lead handbook at
`/Users/assistant/Projects/juno/docs/handbook.md`. It is not part of this repository, and work from any
other checkout doesn't need it. Where the two differ, this file wins.

| Recurring failure                                       | Structural enforcement                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A polished mockup differs from the installed screens    | `ui-lab/main.tsx` imports the actual app entry. `npm run check:ui` rejects a separate review app or theme graph. Review the installed routes.                                                                                                                                                                                                   |
| A stale bundle is reviewed after the build failed       | Production browser servers compare `build-source.json` with current product inputs and reject stale assets. Intentional archive checks identify their separate artifact explicitly.                                                                                                                                                             |
| Mobile chrome clips or changes navigation identity      | App roots remain in normal document flow; `check:ui` rejects the actual released fixed-root rule. Installed-shell checks measure document extent, exposed control edges, header centering and shared brand/search/account placement. Actual installed-iOS cold-open and keyboard/resume evidence is required before releasing viewport changes. |
| Wrapper tests miss different text sizes and tiny glyphs | Browser checks measure actual user/agent Markdown text, shared RoleLabel styling and glyph dimensions, plus settled bidirectional navigation. Unit discovery includes all test-directory unit tests.                                                                                                                                            |
| Global CSS silently overrides shadcn/Radix states       | One `ui/theme.css` entry, layered foundation focus rules, primitive-owned states. `check:ui` rejects the historical global product focus override.                                                                                                                                                                                              |
| Add/Edit lose name, avatar or role controls             | Use `PebbleProfileFields` in all profile flows. `check:ui` enforces reuse; browser/native tests verify persistence, including photo → shape → saved photo.                                                                                                                                                                                      |
| Sidebar organization changes chat membership            | Schema-3 sections contain stable direct/group placements only. Native groups own explicit rosters. Migration archives exact old layout/provenance, preserves shortcuts and reporting, and never creates a chat. Domain, production-browser and both native acceptance jobs cover the separation.                                                |
| Handles and reorder menu clutter return                 | Whole rows/tiles/section headers drag; keyboard reordering uses Alt+Arrow. `check:ui` rejects exposed grip controls and reorder menu items.                                                                                                                                                                                                     |
| UI tests pass while real agent setup fails              | The `native-owner` CI job runs the actual owner app and bridge against pinned Hermes in a disposable home. Do not substitute mock-only checks for this gate.                                                                                                                                                                                    |
| Mobile fixes pass checks but text is still misaligned   | Phone browser checks compare the composer field and send-control centers, not just viewport containment. Inspect the settled iPhone and Android screenshots.                                                                                                                                                                                    |
| Committed replies pop or duplicate a live turn          | `SendProjection` preserves displayed timestamps. Reaction events update addressed rows directly; polling cannot replace the transcript during a live turn. Browser checks exercise reaction arrival during streaming and stable touch controls at completion.                                                                                   |
| A model is told to use a tool it cannot discover        | Reaction guidance checks the native enabled definitions. Native acceptance describes the deferred schema before invoking it, with catalog listings disabled and an existing saved tool selection, on both supported Hermes builds.                                                                                                              |
| Reaction decoration or misplaced mobile menus return    | Browser checks assert transparent, borderless and shadowless reactions in normal/selected/hover states, and right-click/keyboard/press-and-hold sidebar menus without overflow buttons on desktop, iPhone and Android. Inspect their settled screenshots.                                                                                       |
| Connections fixtures conceal impossible service states  | Use separate OAuth and API-key services. Browser checks cover sign-in refresh, failed key receipts, preservation of unsaved tool edits, guarded navigation and fixed outer scroll position.                                                                                                                                                     |
| Reconnection closes setup or flashes the chat           | Transport restoration preserves navigation, drafts and message elements. Shared desktop/phone checks interrupt a real browser stream during both Add flows, retain all fields and assert no transient red banner.                                                                                                                               |
| Reporting and detailed roles disappear from Add/Edit    | `ReportingField` and `RoleDetails` are required in all profile flows by `check:ui`; browser/native checks verify persistence, and the bridge rejects reporting cycles before native writes.                                                                                                                                                     |
| Reconnect overwrites profile or connection edits        | Feature reducers own baselines, drafts, conflicts and submission generations independently of the transport. `WorkspaceDomain` decodes profile data/receipts; AST guards reject raw migrated calls and comment-only/unused-helper composition. Recovery journeys cover all editors.                                                             |
| New messages move the conversation in one frame         | `TranscriptFollow` owns live viewport interpolation and cancels on manual scroll. Stable receipt keys animate each new row once. Real-frame desktop/phone checks cover sending, first reply, reduced motion and scrolled-up readers.                                                                                                            |
| Disk updates are mistaken for loaded native code        | Owner-local runtime status distinguishes absent, verified and unknown disk copies; loaded state stays unknown. Exact-package CI covers provisioning, partial sync, changed tool definitions and historical Python rollback without install/update model turns.                                                                                  |
| Legacy UI overrides and duplicate dialogs return        | All product styles load in the components layer below kit utilities. DialogContent owns sizing; DiscardChanges owns every discard prompt; Button owns destructive states. check:ui rejects the old paths and audit-agent-guards rejects the historical source. Desktop/phone checks cover light/dark contrast and compact dialogs.              |

Main Pebble reporting/Instructions management has no enable switch. Ask-first
behavior belongs in current agent guidance: unsolicited changes need a question;
a clear owner request already authorizes that change. Server checks still enforce
current Main identity, stable targets, acyclic reporting and current revisions.
Tests must cover legacy disabled metadata and a Main transfer with queued work.

Org chart verification checks fixed card geometry and rendered parent/report
connector endpoints. Task history comes from native Hermes events/comments/runs.
A native acceptance task must produce its result in the existing Bot Chat; a
worker's final CLI reply alone does not prove delivery. Keep install/update checks
model-free and run that scenario only in disposable acceptance homes.

Use the project [verification skill](.agents/skills/verify/SKILL.md) for the
maintained app-driving recipe and feature map.

[DESIGN.md](DESIGN.md) is the source of truth for every design decision: tokens
in `design/tokens.json`, the generated [reference page](docs/design/index.html),
components, interaction and motion rules. Change it first when a design needs
something it doesn't cover.

Read the [UI standards](docs/UI_STANDARDS.md) before changing the interface.
Record each new, revised, or exceptional UI decision there with its reason and
evidence. Update the active rule and append a decision entry in the same pull
request. If a UI diff follows an existing rule without changing it, cite the rule
and give the reason in the PR description. The UI decision check validates the
record or citation.

For UI changes, run `npm run check`, the relevant production browser flows, and
inspect settled desktop/phone screenshots. Use the native owner check when a
profile, avatar, setup or chat contract changes. Tests establish the exercised
behavior, not owner visual acceptance or every platform's performance.

Keep copy short. UI selection/focus uses the neutral theme; avatar colors are
independent. No external design/source upload without the owner's authorization.

Peer exchanges execute in separate hidden native profile sessions. Native middleware
must consume message_agent/pebble_exchange without throwing: Hermes falls back to
canonical delivery after middleware exceptions. Never register exchange sessions as
owner sessions or inject owner-action guidance into them. Hermes 0.21.7 uses its
supported CLI bot-author environment and target-profile secret environment; legacy
builds refuse this lane. Native acceptance checks raw canonical stores, real
profile SOUL and bot authors reaching a synthetic memory provider. A delivery with
an ambiguous process/report outcome stays uncertain and never automatically reruns.

Browser authority, leases and event recovery have one owner in `OwnerSession`.
Features use its stable `SessionClient` port. A stream-only failure must not
cancel RPC, replace a valid lease, reset a screen or disable a healthy chat.
Initial-open snapshots record the recovery revision they cover; newer gaps need
a fresh read. Keep ticket, health and resource flights bounded and independent.
The source guard rejects wire-client imports outside the session owner.

Before writing or changing tests, follow TESTING.md.
