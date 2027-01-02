# Installed-owner implementation status

Checked on 1 January 2027.

## Now

- **Live version:** 0.7.25-preview.85, commit `470f609` (#114), a development
  preview. To check again, open `version.json` on the running app and compare it
  with [release.json](../release.json).
- **What that proves:** `version.json` shows the web release being served. It does
  not show which copy of the plugin a running Hermes process has loaded. See
  [updates](UPDATES.md).
- **Supported Hermes builds:** 0.21.0, 0.21.7 and two revisions of 0.23.5, all
  listed in `release.json`. Some features need a particular build. Voice calls are
  not offered on 0.21.0. Only 0.21.7 can share a Codex login with a new pebble or
  turn on the experimental Computer viewer.
- **Not released:** pull requests from #121 on are on `main` only. So far they change
  tests, checks and dependencies, plus a small change to attachment uploads.
- **Packages:** GitHub Releases stop at v0.7.21-preview.1. For 0.7.25-preview.85, the
  page the live app serves, with its 11 script and style files, is identical to the
  package its release check verified. That check began on 13 December 2026 (#72).
  0.7.22-preview.60 was installed privately before it existed. This page makes no
  claim about how other versions were installed.

The [request log](BUGS_AND_IMPROVEMENTS.md) has the state and evidence of every
owner request. [DESIGN.md](../DESIGN.md) describes the current design.

## What is live

The main features, not a full list:

- Sections and explicit group chats. They replaced Crews. The owner or an agent can
  create a group from a chosen list of members.
- The redesign: phone home with chats pushed over it, swipe navigation, desktop
  sidebar, search palette, grouped settings and pebble details.
- Recent-first history, and recovery that keeps drafts and open screens.
- Approval and question cards in the chat, and approval scopes.
- Tasks with an off switch, and the org chart.
- Plans and project goals, written for pebbles and boards. Goals for Crews ended
  with Crews: old links are archived and new ones are refused.
- Proactive setup: an optional routine the owner reviews before it is saved.
- Sending files in direct chats. Photos, video and documents from agents open in chat.
- Message alerts on each device.
- Linking a native device from Settings. No native app is in this repository.

### Voice

[Voice setup](VOICE_SETUP.md) is the owner's guide. In short:

- **OpenAI and Grok** hold a live spoken call and hand work to the pebble.
- **ElevenLabs** transcribes the microphone and reads the pebble's own Hermes reply
  aloud.
- **Keys:** a voice key already saved in Hermes can be reused. Otherwise the owner
  enters one privately in the pebble's Voice settings.
- **Dictation** appears only in Safari, where Apple's built-in speech recognition is
  available. Other browsers do not offer it.
- **Not verified:** calls with a configured provider on a real iPhone.

### Video calls

The app stopped offering video calls in 0.7.22-preview.61 (#33). Saved video calls
show as “Call ended”. The bridge still has the video-call operations, including
starting a call.

## Test record

The release check ran on exactly the released source. The full suite ran on the
commit just before it, which lacks only the last release change (#114). The earlier
full suite ran on an older commit and is listed because it is the last iPhone-sized
run that finished.

| Check                                                                                                                                           | Result                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [Release check](https://github.com/enterkey-io/pebble-crew/actions/runs/50979753494), 22 December 2026                                          | Passed on Hermes 0.21.7: install, upgrade from v0.7.21-preview.1, restart, update, rollback and failed activation. |
| [Full suite](https://github.com/enterkey-io/pebble-crew/actions/runs/50970984040): desktop browser, components, native Hermes 0.21.7 and 0.21.0 | Passed.                                                                                                            |
| Same run: Android-sized Chromium                                                                                                                | Failed: 342 passed, 8 skipped, 2 failed (`chat-notice.spec.ts`, `section-motion.spec.ts`).                         |
| Same run: iPhone-sized WebKit                                                                                                                   | Cancelled before it finished.                                                                                      |
| [Earlier full suite](https://github.com/enterkey-io/pebble-crew/actions/runs/50964505887): iPhone-sized WebKit                                  | Failed: 334 passed, 16 skipped, 2 failed (`message-focus.spec.ts`, `message-motion.spec.ts`).                      |

So no complete phone-suite pass is on record for the live code. GitHub's checks run
no native suite on Hermes 0.23.5; unit tests cover that build's support there
(`test/plugin/test_hermes_0235.py`). Native fixtures were run on it by hand before
the live commit: 17 of 17 passed on `d3e37f7d` (#36), and on `944c2bc6` seven
passed and ten failed the same way on both revisions, which was put down to the
cloud machine (#78). `voice_preferences` passed on both. These browsers are
simulations, not a real iPhone.

## Still open

- Every check in the
  [real-iPhone list](BUGS_AND_IMPROVEMENTS.md#checks-only-a-real-iphone-can-settle).
- Creating a pebble with a shared Codex login on Hermes 0.23.5 (PC-127).
- The Computer viewer (PC-019).
- A manual screen-reader and device review (PC-023).
- Three requests whose state could not be verified: PC-051, PC-140 and PC-151.
- The list “Still required before the full plan is complete” at the end of the
  history below. It was not checked again, and its first item is partly out of date:
  it lists OAuth model grants as missing, but the shared Codex login has worked on
  Hermes 0.21.7 since #9. It is refused on 0.21.0 and on both 0.23.5
  revisions, where the refusal was checked by hand (#36, #78) and again in a disposable
  home on 2 January 2027, leaving no profile behind. This page makes no claim about
  other OAuth or credential-pool grants.

## History

Everything below is the older record, kept as it was written. “Candidate” and
“unreleased” were true at the time. The sections above replace it.

**0.7.8-preview.22 candidate:** Approval and question cards share the native
conversation timeline. Persistent management requests use their original creation
time, and observed cards keep their message anchors through sends, reloads and
reconnections. Resolved management approvals collapse to expandable records;
pending and uncertain outcomes retain their review controls. Desktop, iPhone,
Android and isolated native checks passed; final package acceptance and owner
installation are separate gates.

**0.7.8-preview.21 candidate:** Whole-Crew sidebar dragging, independent collapse chevrons, right-click/press-and-hold action menus and contextual Crew/section creation; darker dark-mode rail and matching main/details surfaces. Send during active native turns with separate Stop; native-anchored live restoration with a positioned snapshot/event handoff; inline MP4 playback and a zoomable video viewer; locally filtered slash commands with in-conversation results; neutral circular composer actions; blue unread
indicators at the row edge and pinned badge position; centered photo zoom; full
org-card interactions and shared handle inputs. Task lanes have padded drop
indicators and persistent owner-local ordering. Activity retains a fixed header
and one scroll owner with a reachable comment form. Approval and native question
cards live in the conversation. Pending management/tool approvals notify the
Main Pebble once through the existing Bot Chat without releasing the owner gate.
Native credentials remain on the owner's Hermes host. Both pinned builds have
passed deterministic native card/notification checks; final package publication
and owner installation remain separate gates.

Final additions include immediate unread clearing, selective reaction-only turns,
rounded inline photos and uncapped sidebar role labels. The shared composer
offers Voice when empty and Send when typing, with a soft circular attachment
control and a faint edge in both themes. Native reaction-only checks pass on both
supported Hermes builds without changing owner personas or stored history.

Crew setup now collects description and members. Separate ad hoc Group chat
creation leaves sidebar membership unchanged. Shared member mentions, speaker
avatars and owner-local group reactions use real native room events. Reactions
align with their message side; current group feedback enters the next native
turn. A reaction-only group turn uses Hermes's `(pass)` convention.

**0.7.8-preview.20 candidate:** Main Pebble reporting/Instructions management has
no blocking switch. Per-turn guidance requires asking before unsolicited changes;
a clear owner request already authorizes its change. The org view is a connected,
fixed-card chart with pan/zoom, keyboard navigation and separate unattached trees.

Task creation and editing put Title first and expose Status. Cards use grab
cursors and an inset drop target. Native text edits and normal queue promotion do
not cause false movement conflicts. Activity exposes native events, timestamps,
authors, comments and worker summaries. Native worker outcomes are delivered once
to the existing Bot Chat, with durable uncertainty handling. Worker guidance
requires progress and verified-result comments. Owner pauses of idle tasks cannot
briefly put them in the execution queue.

The initial terracotta accent is superseded by preview.21: actions, selection
and focus remain neutral. Unread messages use blue indicators. Publication, package acceptance and owner installation are tracked
separately; this source entry does not claim the owner's host has been updated.

**0.7.8-preview.19 candidate:** shared components own dialog sizing, destructive
states, toggles and disclosure controls. Product styles load below the kit’s
utilities; the old overrides and copied discard dialogs are removed. Tasks use
content-sized editors, clear creation results, status controls and card movement.
Assigned To do tasks enter the native Hermes dispatcher, and @ comments notify
the enrolled agent’s existing Bot Chat. The app wordmark uses the locally bundled
Caprasimo font from the website. Native profile data and credentials stay on the
owner’s host. Publication and installed-owner verification are separate steps.

**0.7.8-preview.15 candidate:** voice uses one persistent owner-wide reference to
Hermes's saved credential, with a separate voice choice for each pebble. Existing
explicit approvals are reused. Completed key-replacement requests do not replay
when switching editor tabs. Keys remain in native Hermes storage.

Role editing uses one optional Instructions field for the job, steps and limits.
Existing role text carries over. Title and Description stay in Profile, and
Hermes personality and memory files remain intact. Chat photos open in a
borderless viewer with wheel, keyboard, pinch and drag controls.

Source, desktop, phone and isolated native checks passed. The release gate tests
the final archive before publication. Publishing does not upgrade an owner's
Hermes installation.

**0.7.8-preview.14 candidate:** voice selection groups
native choices under Female, Male and Other (unclassified/custom voices). The
unreliable speed control is removed from preview and live settings. Explicit
settings saves remove the app's old delivery hint while preserving owner
instructions; session creation ignores that hint without rewriting configuration.
Source, desktop/phone and isolated native checks passed locally. Release-package
verification and publication are separate from upgrading the owner's installation.

**0.7.8-preview.5 candidate:** the shared shadcn React foundation now covers the
complete general catalog and all 21 AI patterns. Settings, Add/Edit, connections,
navigation, transcript, composer, Markdown, approvals, private prompts and voice
use that graph. Native profile reducers, receipt identities and the existing
scroll controller remain the state owners. Optional native features without
verified contracts stay inactive. See [execution decisions and verification](SHADCN_EXECUTION.md).

**17 October 0.7.8-preview.4 candidate:** owner bubbles follow the selected
Pebble's palette; Snow retains neutral gray and existing `white` identities.
Native hierarchy context and introductions identify the same Main Pebble by
handle and full reporting path. The voice integration reuses Hermes's pinned
GPT-Live session builder, credentials, WebRTC protocol and native prompt surface.
It adds private inline setup, saved voice/requested speed, output-only preview, call controls
and receipt-matched final results. Native 0.21.0 keeps text chat and reports voice
unsupported; Grok live is not offered under the native-support requirement.

Keys stay in the owner's native credential storage and out of the transcript.
Live audio and bounded recent chat context go to the explicitly selected OpenAI
provider. Install/update checks never use provider calls or owner models. Local
acceptance uses disposable native homes, a deterministic model and a local WebRTC
peer. Physical-phone/provider access and owner-host deployment are separate checks.

**17 October 0.7.8-preview.3:** unsectioned pebbles are a flat list below pins,
without a default heading or collapse control. Custom sections are optional;
None returns a pebble to the plain list. Owner account photos can be uploaded,
changed or removed through the account menu and Account settings. The photo-only
control uses an account icon when empty and saves a bounded PNG in the owner's
existing Node/SQLite or Worker/D1 login store, separate from Hermes profiles.
No new owner setup or database migration is required.

**17 October 0.7.8-preview.2:** pinned tiles center the avatar in their upper third,
with the name and a two-line role label below. The corner action menu no longer
pushes the avatar downward. Incremental fixes use preview suffixes within 0.7.8.
The same update adds authenticated native agent images/file downloads in direct
Bot Chats, Markdown/code/table formatting and selected-conversation restoration
on reload. [Media limits](AGENT_MEDIA.md) and
[voice feasibility](VOICE_FEASIBILITY.md) describe the supported boundary and
proposed next work. Voice capture and Crew/room generated attachments remain open.

**17 October 0.7.8 candidate:** initial opening uses one quiet progress view until
the native conversation is restored. Reconnection keeps the existing app mounted.
Actual activity labels settle in their reserved lane, send/stop glyphs crossfade
inside one action target, and the existing Radix tooltips share cold/warm timing.
Long owner messages use more of the phone width. See the
[implementation plan](INTERACTION_POLISH_PLAN.md) and
[React Bits assessment](REACT_BITS_REVIEW.md); no React Bits source or dependency
is included. Crew semantics and agent-exchange overlays remain separate work.

**16 October 0.7.0 update:** the actual app now uses the independently reviewed
shadcn/Radix foundation across chat, Settings, Add/Edit pebble, account, requests
and connections. The update includes integrated details motion, persistent custom
sidebar organization/native Crew chats, owner-local search, immediate message
metadata/receipt correlation, expanded avatar choices and the owner's narrower
message/darker reply treatment. See the current [review](UI_RESET_REVIEW_CHECKLIST.md),
[work log](UI_RESET_WORKLOG.md) and [release notes](releases/0.7.0-preview.1.md).
The records below describe preceding implementations; their passing checks did
not establish the visual quality accepted by the owner. Native Computer startup,
all-device performance and owner-host acceptance remain separate checks.

**16 October 0.6.0 update:** the owner authorized inline implementation of the
[design system](PEBBLE_CREW_DESIGN_SYSTEM.md) and [UX plan](PEBBLE_CREW_UX_IMPLEMENTATION_PLAN.md).
Settings, New/Edit pebble, Crews, account/connection/request flows and chat now
share production components and tokens. All PC-008–PC-023 have implementation
and automated coverage recorded in [the backlog](BUGS_AND_IMPROVEMENTS.md) and
[verification report](compatibility/preview-0.6.0-local.json). Native files are
implemented for direct chats. The optional Computer transport is tested against
real native ticket/RFB/control code with a synthetic framebuffer; full Linux
Xvnc startup/device testing remains open. Generated-output indexing and group
attachments are deferred. No formal accessibility certification is claimed.

The default distribution is one installable plugin, with optional independent
hosting. Publishing an update does not upgrade an owner's remote Hermes host.
The following section records the preceding 0.5.0 baseline; the 0.6.0 changes
and limits above supersede its UI details.

Implemented and exercised locally:

- The conversation UI follows the reviewed three-pane hierarchy: pinned pebbles,
  compact sectioned rows, role chips/native previews, crew avatar stacks,
  bounded message bubbles/native timestamps/authors, compact composer and the
  selected identity/routines panel. Accessible tablet/phone drawers support
  focus containment, Escape, browser Back and restoration. No unsupported
  attachment/voice/Library/Computer controls are offered.
- Live authoritative roster reconciliation covers local changes, model proposals,
  outside native metadata/profile changes, two browsers and missed events.
  Native read clocks use active message row IDs; read cursors only advance.
  Profile incarnation witnesses survive rename and distinguish clones/reused
  names. Old sessions, drafts, handles and approvals cannot bind to replacements.
- Native pins/order, Hide/Unhide, scoped routine pause/resume and exact owner-
  reviewed deletion. Native deletion protects the default/lead, direct reports,
  active sessions and live crews. Hermes 0.21.7 can report files removed with
  identity settlement pending; that remains a partial receipt, never a false
  success or automatic destructive retry. Inspection never repeats deletion.
- New presentation/read-cursor tables are optional schema-1 additions. Code
  rollback preserves them, owner login and unrelated native state. See
  [update guidance](UPDATES.md) and [local evidence](compatibility/preview-0.5.0-local.json).

- Pebble Crew branding and maintained repository references. Primary-agent
  detection returns the existing native display name, and onboarding explicitly
  identifies the existing Hermes agent whose handle and avatar are being edited.
- Concise owner login and primary-agent setup with no provisional product
  branding. Animated iris avatar by default, shape thumbnails and circular
  color swatches, selected-preview matching, and an empty photo-upload state.
  Existing native photos remain available; a stock image no longer selects
  photo mode during onboarding. Browser checks include that regression,
  animation, mobile fit, photo round trips and saved appearance.
- Documented event framing, blank-line compatibility for existing probes,
  bounded operator readers accepting either separator, explicit `revoke --all`
  / `{"all":true}` safeguards, setup-link remaining lifetime and legacy rollback
  configuration retention. Legacy guides are marked with their version scope.
- Combined installable archive containing prebuilt web UI, Node/SQLite login and
  the native Python integration. Positive checksum inventory, locked production
  dependencies with lifecycle scripts disabled, immutable release snapshots and
  persistent owner keys outside replaceable code.
- One public origin with a narrow, bounded loopback proxy; browser login cookies
  are not forwarded to Hermes. A private first-use link removes its fragment
  immediately and opens admin setup without code/address entry or pairing.
- Foreground supervision with child/native recovery, stable launcher, generated
  systemd-user/launchd/container definitions, code-only update activation and
  readiness rollback. Unsupported data migrations are refused. Actual deployment
  supervision, Linux boot and container replacement still need owner-host proof.
- Real archive/CLI/browser acceptance from ordinary profiles with zero managed
  bots, plus native Bot Mode replies, independent service/native/manager crashes,
  draft/login/history preservation, installed updates, rollback and deliberate
  bad-release activation. Disposable local fixtures do not certify remote routes.

- Maintained Better Auth username/password login; one administrator, one-use
  installation proof, atomic bootstrap, no public signup/reset, database sessions
  and rate limits, secure HttpOnly/SameSite cookies, no auth telemetry.
- Equivalent Node/SQLite and Cloudflare Worker/D1 owner services. App configuration,
  login and signing keys belong to the owner's host. In combined mode the web
  listener forwards streams to its fixed loopback integration without storing
  transcripts. Independent hosting retains direct browser-to-Hermes transport.
  No vendor account, content database or relay.
- Operator-enrolled Ed25519 public-key trust on Hermes, five-minute browser tickets,
  authenticated lease renewal and independent stream expiry. Ordinary login can
  obtain new tickets after restart; pairing is disabled for an enrolled issuer.
- Native primary detection, owner confirmation of public handle and animated/photo
  appearance, canonical Bot Chat enrollment without a model call, optional real
  at-most-once welcome request. No placeholder agent or SOUL rewrite.
- Private Hermes-side identity/team/role/reporting store; stable IDs, retired handle
  reservation, one orchestrator, reporting-cycle rejection and native metadata CAS
  merge. Team section names are mirrored without replacing unrelated metadata.
- Real `workspace_agents` model tool, bundled `bot-web:manage-team` skill, native
  session-store caller binding and per-turn role/identity context. Exact proposals
  wait for owner review. No model self-approval or privilege changes.
- Native profile creation with distinct SOUL and credential/channel mirroring disabled.
  An exact approved grant selects only the primary API-key/custom model provider,
  never the whole .env or an authentication pool. Model setup and selected tools
  complete before canonical chat initialization. Synthetic new-agent model turns
  pass on both supported builds; unsupported model authorization stays partial.
- Installed toolset/skill selection with native empty-list safeguards; native
  connection catalog, API-key cards, native dashboard OAuth with fixed callback
  and PKCE, non-destructive tests and explicit per-MCP-tool permissions. Real
  loopback MCP/authorization fixtures pass on both supported builds. Saved changes
  do not claim runtime readiness merely from configuration.
- Shared low-cost avatar renderer in onboarding, Settings and roster; white palette,
  local photo preparation, independent server raster decoding/re-encoding and native
  profile asset storage. The combined listener forwards photo uploads without
  storing them; photos are never sent to a vendor service.

Still required before the full plan is complete:

- OAuth/credential-pool model grants, resumable repair of partially created agents
  beyond an explicit model-access repair, and bounded standing management grants.
- Runtime activation proof and credential replacement/rollback tests for connections,
  plus native setup of service packages absent from Hermes. Catalog entries do not
  promise installation of arbitrary commands or vendor account services.
- Task dependency/result coordination beyond native messaging and role context;
  the broader public-handle restart matrix and active-job behavior. Native DM
  and local room handoffs with changed handles pass on both supported builds.
- Complete installation/migration/update/supervision acceptance on independently
  installed owner infrastructure, including Linux boot, real container replacement,
  trusted HTTPS ingress and migration from the old API-only preview. The developer's old static preview is not evidence
  of a finished owner installation.

The earlier plans remain the requirements. Implemented subsets above do not waive
remaining exit gates. Local fixture results use only disposable homes and a mock
model; they do not establish behavior of an owner's actual model or services.

Local owner-browser acceptance additionally verifies secure session cookies, idle
heartbeats beyond an accelerated lease, ticket renewal, offline recovery and a real
native gateway restart with an unsent draft and zero replayed sends, photo/shape
switching with saved-photo reuse, team/role edits, password change and ordinary
logout/login. Local Workerd/D1 verifies the same auth library and restart persistence.
The owner package installs and starts separately from the development checkout.
These results are development evidence, not an installed-owner launch pass.

Machine-readable local evidence: [owner-instance-local.json](compatibility/owner-instance-local.json).

Combined package evidence: [installed-plugin-local.json](compatibility/installed-plugin-local.json).
Both supported source builds pass 33 local installation/browser checks each,
including an interrupted first installation. Each runs one synthetic inference;
metadata probes are separate. The tested combined archive is identified by SHA-256.

The experimental Computer viewer remains disabled by default while Linux
acceptance is open. Explicit operator-only test opt-in is
`HERMES_BOT_WEB_EXPERIMENTAL_COMPUTER=1`; native revision/host checks still apply.
