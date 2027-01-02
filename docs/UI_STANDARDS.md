# Pebble Crew UI standards

This is the current product reference for Pebble Crew's installed web app and
PWA. The [component provenance](UI_COMPONENT_PROVENANCE.md) records where the
building blocks came from. Earlier design plans are historical.

## Active standards

| Area                     | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Shared implementation                                                                                                                                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Theme and controls       | Use one semantic theme across the installed app and review. Use the owned React shadcn controls and Radix behavior for fields, buttons, menus, tabs, and dialogs. Use semantic colors for interaction states. Keep avatar colors independent of the interface theme. Follow [DESIGN.md](../DESIGN.md); token values change only in `design/tokens.json`, and the web stylesheet and [reference page](design/index.html) are generated from it. The deep-purple swoosh is the only brand hue in the chrome: it sits behind the sidebar and faintly behind chats, is decorative only, and never marks selection, focus or status.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | [Theme](../apps/web/src/ui/theme.css), [tokens](../design/tokens.json), [controls](../apps/web/src/components/ui), [swoosh](../apps/web/src/ui/Swoosh.tsx)                                                                                                  |
| Page layout              | Keep the app root in normal document flow. The phone workspace reserves the system safe areas once for every page. No control or overlay sits in the status bar, Dynamic Island or home indicator area; keep 8 px clear of each, while content may scroll underneath. Dialogs and sheets apply the same viewport measurements in their own layer. Keep titles, close controls, and the composer reachable at cold open and after the keyboard closes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | [Workspace panels](../apps/web/src/ui/WorkspacePanels.tsx), [phone layout](../apps/web/src/ui/mobile.css), [viewport](../apps/web/src/ui/viewport.ts), [dialog](../apps/web/src/components/ui/dialog.tsx), [sheet](../apps/web/src/components/ui/sheet.tsx) |
| Sidebar and status       | On desktop, keep brand and search in the header and account in the footer. The phone list follows the iOS home layout: account at the top left, brand centered, New at the top right, and a full-width Search pill floating at the bottom. Phone rows show the last activity time and never a selected state, because the list and the chat are never visible together. Roles read as plain text after the name ("Name · Role") in rows and pins. On phone, a horizontal swipe anywhere moves between the retained chat and the list; both pages follow the finger and settle on release. Pair the connection dot with visible status text in both themes. The account avatar has no decorative border. When the phone list opens, focus the navigation region and leave keyboard focus indicators on the controls.                                                                                                                                                                                                                                                                                                                                                                                                                                              | [Rail](../apps/web/src/chat/Rail.tsx), [role label](../apps/web/src/ui/RoleLabel.tsx), [swipe between pages](../apps/web/src/ui/swipe-pages.ts)                                                                                                             |
| Sections and group chats | Sections organize the sidebar. Reordering a section opens a moving gap between sections; it never highlights a section as a container. Save on drop and restore spacing on cancel. A group chat has explicitly selected members. Moving a row or adding a shortcut leaves conversation membership and reporting intact. Tap to open. Press and hold in place to show options. On touch, keep moving the same finger after the hold to drag; with a mouse or trackpad, drag the row itself. Confirm before deleting a group chat. Show the group portrait’s +N count in the shared neutral inverse Badge with bold text at least 12px.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | [Organization rail](../apps/web/src/ui/OrganizationRail.tsx), [sections and groups contract](SECTIONS_AND_GROUPS_IMPLEMENTATION.md)                                                                                                                         |
| Editors and dialogs      | Use a shared page header or dialog close control. Keep the header and actions reachable when a form scrolls. Put editor tabs and scroll behavior in the shared editor layout. Use the shared discard confirmation for unsaved changes. Pebble details is a page stack of shared grouped lists: rows push Library, Routines and Computer, or open the editor on their tab. When the server refuses what a primary button would do, the reason is plain text directly above the footer, never only inside a closed section; it may leave sight while a phone keyboard is open.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [Page header](../apps/web/src/ui/primitives.tsx), [editor layout](../apps/web/src/ui/EditorSurface.tsx), [discard confirmation](../apps/web/src/ui/DiscardChanges.tsx)                                                                                      |
| Chat and approvals       | Use shared Message, Prompt Input, and Confirmation compositions. Keep Send, Stop, and Voice in one action position. Center the controls in a one-line composer and keep their height from the bottom edge fixed as the draft grows. When composing, show Send. On a phone, Return inserts a line break. Preserve the draft and reading position through navigation and recovery. Follow new replies at the bottom and keep a scrolled-up reader in place. Remove the temporary bubble if a send fails or remains unconfirmed. Keep the draft and show the delivery state. Keep pending input reachable. Menus and panels opened from the composer (commands, mentions, the model picker) float over the conversation at the composer's width in `ComposerOverlay` and never move messages; command results stay in the message stream where they ran. An approved or failed request leaves a compact receipt; a denied or withdrawn request leaves the chat. A request the server can no longer run offers Dismiss, never a disabled Approve. Explain unavailable conversations without launching setup. Chat photos and stack cards show server-made smaller copies; the viewer loads only the open photo’s original. A stack card takes its top photo’s shape. | [Transcript](../apps/web/src/chat/Transcript.tsx), [composer](../apps/web/src/chat/ConversationInput.tsx), [AI Elements](../apps/web/src/components/ai-elements)                                                                                            |
| Pins and photo avatars   | Give pin tiles a 100 px minimum and wrap when space runs out on desktop; the phone list keeps three pins across. Captions are one line, "Name · Role", truncated. Show circular photo thumbnails from the owner host, reserve their space on startup, and reuse loaded photos when a section reopens.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | [Pinned tile](../apps/web/src/ui/PebbleTile.tsx), [layout](../apps/web/src/ui/layout.css), [avatar delivery](../plugins/bot-web/workspace.py)                                                                                                               |
| Avatar badges            | Use one badge: gold for needs attention, blue for unread, green for active work; otherwise only the Main star when applicable. Idle has no dot; gray is not a status. Sidebar rows use the avatar badge, except the phone home list, whose rows end with the unread dot (UI-phone-row-unread). Share its position and diameter across states. Photo frames are square circles; the badge center lies on the lower-right circumference. Live pins, header and details share the same activity state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | [Avatar](../apps/web/src/AgentAvatar.tsx), [status dot](../apps/web/src/ui/StatusDot.tsx), [layout](../apps/web/src/ui/layout.css)                                                                                                                          |
| Message mentions         | Resolve known public handles, native profile aliases and unambiguous local roster aliases to stable identities in direct and group messages. Use neutral inline controls with a visible underline, keyboard focus and a read-only profile popover. Preserve the original token and copy text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | [Mention rendering](../apps/web/src/chat/MessageMention.tsx), [identity lookup](../apps/web/src/chat/mentions.ts)                                                                                                                                           |
| Startup                  | Show the flat brand pebble from the first frame: foreground ink with background-colored eyes over the swoosh, hopping eagerly while it glances and blinks. No Main Pebble shape, badge or progress line. Respect reduced motion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [Startup screen](../apps/web/src/StartupScreen.tsx), [shared avatar](../apps/web/src/AgentAvatar.tsx)                                                                                                                                                       |
| Motion and feedback      | Use the shared timings and respect reduced motion. Keep automatic transcript movement under one controller and yield when the reader scrolls away. Pair meaningful color states with text or another visible cue. Keep button names and focus available to keyboard and touch users.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [Theme tokens](../apps/web/src/ui/foundation.css), [transcript controller](../apps/web/src/chat/viewport-motion.ts), [icon button](../apps/web/src/components/ui/icon-button.tsx)                                                                           |

Chat bubbles offer Pebble color and Neutral in General settings. Neutral uses the
current theme’s muted surface and foreground. The device remembers the choice.

## Open choices

- **Order of the connection dot and label.** The current footer inherits the
  desktop dot-first order. The design decision on order for right-aligned
  statuses is open. Visible status text is an active requirement.

## Recording and reviewing changes

Update the active rule and append a decision in the same pull request whenever
a change introduces, changes, clarifies, or makes an exception to a UI rule.
Record the decision when it is made, even if its implementation follows in
another pull request. Mark a choice as open until it is settled. Cite the
decision ID when implementing a choice already recorded.

For a pull request that touches the web UI and applies an existing rule without
changing the design, add a line to the PR description in this form:

```text
UI unchanged: UI-theme-controls. Replaced a local button with the shared Button and kept its appearance and behavior.
```

The CI check requires a new decision entry or a cited existing rule with a
reason. Reviewers check whether the reason matches the diff. A code change can
affect the interface even if the edited file lives outside the web app. Record
those decisions as well.

Review affected routes in the production build. Inspect settled desktop and
phone screenshots in light and dark themes. Check the affected states,
accessible controls, and the way out of each view. Use the installed iPhone
for changes to the viewport or keyboard. Record emulator and device evidence
separately. See the [verification recipe](../.agents/skills/verify/SKILL.md).

Loading starts
with an empty avatar space, then fades in the Main Pebble's saved shape and color.
That shape is the visual loading indicator: it glances, blinks and gently hops;
there is no default-purple swap or progress line. Reduced motion stays static.

Each avatar has one badge slot. Show gold for attention, blue for unread, or green
for active work; otherwise show the Main Pebble star when applicable. Never add a separate gray
photo-status dot. Photos use a square circular frame; every badge is centered
halfway across its lower-right circumference. Pins, chat headers and other
photo-avatar contexts use the same anchor.

Unread navigation uses compact pills ("3 unread ⌄", "1 needs you ⌄") at the top and bottom of the sidebar list
when unread chats are outside the visible area; on a phone the lower one floats above the Search dock. A button scrolls to the nearest
unread chat in that direction without opening it or marking it read. A visible
pin or shortcut represents the same chat. Collapsed sections retain an unread
dot on their heading. Keep the brand, account footer and iOS page scrolling intact.

## Decision log

Use an unused `UI-` slug for each entry. Write the rule, why it was chosen, and
what proves it or remains to be checked. Add later decisions as new entries
and name the earlier ID when a rule is superseded.

### UI-theme-controls One theme and one set of shared controls

- Date: 2026-11-05
- Decision: Keep the existing React shadcn and Radix components, one theme, and semantic tokens.
- Why: A separate theme or copied interaction causes screens to drift.
- Evidence: The [provenance record](UI_COMPONENT_PROVENANCE.md) identifies production consumers. The UI checks enforce the shared theme and component use.

### UI-phone-safe-areas The workspace owns phone safe areas

- Date: 2026-11-05
- Decision: Apply the safe areas once in the phone workspace. Shared overlays handle their own viewport bounds.
- Why: Settings and Org chart missed screen-level padding and their close controls fell under the status area.
- Evidence: The [installed-shell tests](../test/mobile/installed-shell.spec.ts) exercise both pages and return to chat. Installed-iPhone confirmation is separate.

### UI-sidebar-layout Keep the sidebar controls and role labels consistent

- Date: 2026-11-05
- Decision: Keep brand and search above the list and account below it. Share role labels between pins and rows. Support both installed phone edge swipes. Keep normal scrolling and row taps available outside the outer gesture gutter.
- Why: A different phone layout made controls harder to find and removed the direct way back to a conversation.
- Evidence: The [installed-shell tests](../test/mobile/installed-shell.spec.ts) check the actual controls and labels. The [gesture tests](../test/mobile/composition-and-gesture.spec.ts) also send browser touch input in both directions.

### UI-docked-sidebar-footer Keep account settings available while the list scrolls

- Date: 2026-11-05
- Decision: Keep the header and account footer outside the scrollable list. Fill the available sidebar height on desktop and respect the app safe areas on phones.
- Why: The desktop resizable panel could scroll the entire sidebar and leave the account controls below the visible window.
- Evidence: The [sidebar browser checks](../test/chat-workspace/interface-preferences.spec.ts) scroll a long roster in a short viewport and open Settings from the stationary footer.

### UI-installed-sidebar-scroll-to-top Use native status-bar scrolling in the installed iOS sidebar

- Date: 2026-11-05
- Decision: Let the document own vertical scrolling while the standalone iOS sidebar is open. Dock the header and account footer inside the safe areas. Preserve the sidebar offset when returning to chat and keep the transcript's own scroll position.
- Why: [WebKit disables native scroll-to-top on nested scroll views](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/RemoteLayerTree/ios/ScrollingTreeScrollingNodeDelegateIOS.mm#L359-L365).
- Evidence: The [installed-shell browser test](../test/mobile/installed-shell.spec.ts) verifies the document offset, docked controls, and retained draft. Confirm the status-bar tap on an installed iPhone before release.

### UI-sidebar-navigation Keep area switching and reordering in the sidebar

- Date: 2026-11-05
- Decision: Chat and Tasks switch the contents of the open phone sidebar. Open the conversation or board after selection. Sort active conversations by recency within their own section. Pins use the saved order and preview displacement during manual drag. Persist only on drop.
- Why: Area switching should leave the next selection in reach. Recency should never change a deliberate pin order.
- Evidence: [Sidebar order](../test/chat-workspace/sidebar-order.spec.ts) and [area switching](../test/chat-workspace/work.spec.ts) browser checks.

### UI-sent-image-preview Open sent images inside the conversation

- Date: 2026-11-05
- Decision: Use the same inline image and zoom viewer for supported sent image attachments and agent-shared images. Keep the conversation and its draft when closing the viewer.
- Why: A generic download can take an installed web app away from the conversation.
- Evidence: The [attachment browser check](../test/chat-workspace/agent-media.spec.ts) pastes and sends an image, opens it in chat, and verifies the same composer remains after close.

### UI-connection-label Give the connection dot a visible label

- Date: 2026-11-05
- Decision: Show status text beside the connection dot in light and dark themes. Keep the indicator order listed under open choices.
- Why: A lone green dot did not say what was connected.
- Evidence: The [installed-shell tests](../test/mobile/installed-shell.spec.ts) check the connection label in both themes.

### UI-sections-and-groups Separate organization from group chat membership

- Date: 2026-11-05
- Decision: Use sections for placement and explicit participants for group chats. Give a drag priority over the hold menu.
- Why: Moving a row should not change who receives a group message. Holding a row should not leave a menu open during a drag.
- Evidence: The [sections and groups contract](SECTIONS_AND_GROUPS_IMPLEMENTATION.md) records migration and native verification.

### UI-editor-layout Share editor navigation and close behavior

- Date: 2026-11-05
- Decision: Use the common editor layout, dialog sizes, and discard confirmation.
- Why: Per-screen close and scroll rules made editors inconsistent and could make exit controls unreachable.
- Evidence: The [installed-shell tests](../test/mobile/installed-shell.spec.ts) verify the pebble editor close control. The UI checks enforce reuse.

### UI-chat-controls Keep chat controls and reading position stable

- Date: 2026-11-05
- Decision: Use one composer action position and shared message and approval patterns. Preserve drafts and reading position through chat transitions.
- Why: Moving controls and message rows interrupted typing and made live replies hard to follow.
- Evidence: The [verification feature map](../.agents/skills/verify/features/README.md) lists the production chat, request, and recovery journeys.

### UI-account-avatar-focus Keep the sidebar avatar borderless

- Date: 2026-11-05
- Decision: Open the phone sidebar with focus on the navigation region. Show the shared focus ring on the account control only when keyboard focus reaches it.
- Why: Focusing the avatar during navigation drew a ring that looked like a border and made the footer appear selected.
- Evidence: The [phone navigation tests](../test/mobile/navigation-page.spec.ts) check the initial avatar and keyboard focus after the account menu closes in both themes. Chromium also checks Tab order.

### UI-startup-pebble Keep the loading screen focused on progress

- Date: 2026-11-05
- Decision: Center one animated pebble above the progress line. Use the Main Pebble's saved shape when available. Keep Sign out in the account menu.
- Why: Startup needs one clear status and a recognizable avatar. The loader can show the saved shape without requesting a photo or exposing it before sign-in.
- Evidence: The [startup journeys](../test/chat-workspace/startup.spec.ts) check both loading phases, avatar motion, progress placement, and restored chat.

### UI-startup-no-role-badge Show only the animated shape on the loading screen

- Date: 2026-11-05
- Decision: Keep the Main Pebble star in the workspace. The loading screen shows the animated shape alone in both loading phases. Until a Main Pebble is available, use the default Iris pebble.
- Why: The shape makes the loader recognizable. The star denotes a role in the workspace and adds detail with no purpose on the loading screen.
- Evidence: The [startup journeys](../test/chat-workspace/startup.spec.ts) check the Iris fallback, the saved shape without a badge, and the star on the pinned Main Pebble after loading.

### UI-compact-pins-circle-photos Fit three pins and display circular photo avatars

- Date: 2026-11-05
- Decision: Fit three pins at the minimum sidebar width. Keep the larger pin avatar and title label in a compact tile. Center-crop photo avatars into circles and serve a 256 px thumbnail from the owner host. Show no substitute avatar while a photo loads. Share concurrent requests for the same photo.
- Why: Pinning a third pebble should leave room for the conversation. A shared circular crop keeps photos consistent across sizes, and the thumbnail avoids sending the native original to the browser.
- Evidence: The [browser checks](../test/chat-workspace/interface-preferences.spec.ts) verify narrow pin layout, circular crops, and a single photo request without a placeholder. The [native acceptance](../scripts/fixture/management_smoke.py) verifies thumbnail size and confirms the saved original is preserved.

### UI-pin-reflow Keep pinned roles readable when the sidebar narrows

- Date: 2026-11-05
- Decision: Reserve at least 100 px per pin and wrap as space narrows. Keep the avatar above the name and use the same filled role label as the roster. Use one line and an ellipsis for long roles, with the full role in the tile’s accessible name and Pebble details. Keep at least [4.5:1 text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) at rest, on hover and when selected. Hover changes the tile surface and preserves the selected fill.
- Why: Forcing three pins at every width cramped titles and made the light-theme tag compete with the hover surface. This supersedes the three-pins-at-minimum-width rule in UI-compact-pins-circle-photos.
- Evidence: The [browser checks](../test/chat-workspace/interface-preferences.spec.ts) verify tile wrapping at narrow widths, aligned labels for three pins, and contrast in both themes.

### UI-pin-photo-badge Center status badges on the photo edge

- Date: 2026-11-05
- Decision: Place the center of the Main Pebble star and unread dot on the lower-right circumference of a pinned photo. Use the same anchor for both so the unread dot replaces the star in place. In a chat header, center the activity dot on the lower-left edge of the photo and separate it with a 1 px border.
- Why: A circular crop and its rectangular layout box have different edges.
- Evidence: The [unread browser checks](../test/chat-workspace/unread.spec.ts) measure each badge center against the displayed photo radius in both themes.

### UI-conversation-opening Show the requested identity while a conversation opens

- Date: 2026-11-05
- Decision: Show the requested agent name and the shared loading line during an explicit conversation switch. Hide the previous transcript and composer until the requested conversation can accept input. Preserve the previous draft and restore the previous view on a failed switch.
- Why: A visible read-only composer for the previous agent invites a tap that cannot open the iOS keyboard.
- Evidence: The [held-open browser test](../test/chat-workspace/composition-integrity.spec.ts) delays the requested agent and checks its identity, the loading line, and the absence of a composer.

### UI-missing-bot-chat Explain why an existing pebble’s chat cannot open

- Date: 2026-11-05
- Decision: When a managed Hermes profile has no active Bot Chat, name the pebble in a compact error dialog. Keep the current conversation and its draft. Open New pebble only from an explicit setup action.
- Why: A profile can be present in the sidebar before its native conversation is available. Opening the creation form obscures the cause and makes an existing pebble look like a new one.
- Evidence: The [browser journeys](../test/chat-workspace/setup-continuity.spec.ts) check a missing chat in the roster and a stale roster after Hermes loses the canonical chat. The [bridge boundary test](../test/plugin/test_security.py) verifies that opening a missing chat performs no runtime preparation.

### UI-section-avatar-reopen Reuse loaded avatars when reopening a section

- Date: 2026-11-05
- Decision: Paint loaded avatars when section rows return. Keep a bounded cache of successful photo thumbnails in the current app session. A new appearance revision fetches the updated photo.
- Why: Closing a section removes its rows from view. Reopening it should show familiar avatars immediately.
- Evidence: The [sidebar browser checks](../test/chat-workspace/interface-preferences.spec.ts) reopen a section and verify that its photos appear with a single request per profile.

### UI-voice-call-history Show completed calls in the conversation

- Date: 2026-11-05
- Decision: Use a compact trace row with a phone icon, “Voice call ended” and the local end time. Place it between messages by time. Keep it visible after reloading, independent of the optional follow-up. Voice previews produce no entry.
- Why: A call is useful conversation history even if neither side spoke or the agent sends no follow-up.
- Evidence: The [voice browser journeys](../test/chat-workspace/voice.spec.ts) verify receipt placement, reload persistence and a real loopback call ending without captions.

### UI-message-mentions Identify people within message text

- Date: 2026-11-05
- Decision: Give known mentions a neutral inline background and dotted underline. Open a read-only profile popover with the current public handle. Resolve only unambiguous enrolled identities supported by workspace profiles or local room rosters. Preserve original token spelling in history and clipboard text.
- Why: Plaintext mentions were indistinguishable from prose after public handles changed. Reading a profile must leave chat, drafts and agent execution alone.
- Evidence: The message-rendering unit checks cover code, links, emails and unknown tokens. Added production mention journeys for direct and group messages, keyboard activation, clipboard preservation, both themes and phone layouts using synthetic identities. Browser execution and settled screenshot review remain pending because the sandbox blocks loopback listeners.

### UI-cold-avatar-batches Load sidebar photos without a per-photo roster scan

- Date: 2026-11-05
- Decision: Batch visible photos after the roster resolves. Use stable Pebble identities and recheck native incarnation before returning a 256 px thumbnail. Keep the reserved avatar space during loading.
- Why: A cold app load otherwise queues many redundant roster scans and makes photos appear one at a time.
- Evidence: The [browser check](../test/chat-workspace/interface-preferences.spec.ts) loads 35 photos twice with bounded batches. The [owner journey](../test/owner-browser/owner.spec.ts) verifies the real plugin returns a saved native photo through the batch route.

### UI-nested-pebble-editor Return to the Pebble details panel after editing

- Date: 2026-11-05
- Decision: Keep the details panel in phone navigation history when its Edit Pebble dialog opens. Close and browser Back dismiss the editor first.
- Why: Returning directly to chat skips the panel the user opened the editor from.
- Evidence: The [installed-shell browser checks](../test/mobile/installed-shell.spec.ts) exercise both dismissals and a second Back from the details panel to chat.

### UI-chat-open-focus Open chats without a Back focus ring

- Date: 2026-11-05
- Decision: Move focus to the chat heading when leaving the phone list for a chat. Restore Back focus after keyboard Escape.
- Why: A focus ring on Back after selecting a chat looked like a stuck control.
- Evidence: The [installed-shell checks](../test/mobile/installed-shell.spec.ts) distinguish touch selection from keyboard dismissal.

### UI-voice-picker Keep voice choices inside the safe area

- Date: 2026-11-05
- Decision: Anchor the voice list to its trigger, constrain it to the safe editor bounds, and scroll the list independently.
- Why: Centering the menu around a selected item could position a long voice list above the phone’s visible area.
- Evidence: The [voice browser checks](../test/chat-workspace/voice.spec.ts) open and scroll a long list on a short installed viewport.

### UI-voice-provider Keep provider setup in the Pebble Voice tab

- Date: 2026-11-05
- Decision: Use the shared segmented control for provider selection, the private Secret Card for keys, and the same voice selector, preview and call bar for both providers.
- Why: A Pebble has one place to set up or change its voice. Voice previews play a sample without activating the microphone.
- Evidence: The [ElevenLabs voice browser journey](../test/chat-workspace/eleven-voice.spec.ts) exercises provider selection, the saved voice catalog, preview, interruption and the call receipt.

### UI-image-download-contrast Keep image actions legible on every message

- Date: 2026-11-05
- Decision: Use the shared secondary button colors for image downloads and the accent surface on hover. The glyph has its own foreground in every state.
- Why: A download icon could inherit the outgoing message’s dark text while sitting on a dark overlay.
- Evidence: The [pasted-image browser checks](../test/chat-workspace/agent-media.spec.ts) measure the icon against its surface in both themes, including hover and focus.

### UI-sidebar-hold-options Keep a stationary hold distinct from drag

- Date: 2026-11-05
- Decision: On touch, a stationary hold opens the shared options menu, including with slight finger movement. A moving drag cancels the menu. Delete group uses a confirmation and the native Hermes operation.
- Why: A phone could start a drag during a stationary hold, leaving no way to reach actions.
- Evidence: The [phone sidebar checks](../test/mobile/sidebar.spec.ts) cover pebbles, pins, groups, sections and a moving drag. The [owner browser check](../test/owner-browser/owner.spec.ts) exercises native group deletion and reload.

### UI-chat-model-picker Open a provider-first model picker from chat

- Date: 2026-11-06
- Decision: Submitting bare `/model` opens a searchable provider list. Selecting a provider shows its models. The header keeps the current session model visible on both levels. An explicitly typed model still goes through Hermes.
- Why: Users need to see the current model and browse choices without learning command syntax or scanning a combined list.
- Evidence: The [slash-command browser journey](../test/chat-workspace/commands.spec.ts) checks both levels, the current model, the native confirmation, and the absence of a chat prompt.

### UI-shared-chat-markdown Render Markdown in both sides of chat

- Date: 2026-11-06
- Decision: Use the same Markdown renderer for owner and Pebble bubbles. Keep owner paragraph line breaks and raw copy. Preserve literal code, escaped mentions and attachment permissions.
- Why: Owner bubbles were using a separate plaintext renderer and showing the underscore markers.
- Evidence: The [Markdown browser journey](../test/chat-workspace/markdown.spec.ts) checks rendered emphasis, bold, code, lists and tables.

### UI-video-self-view Share camera only while it is on

- Date: 2026-11-06
- Decision: Fit the call frame to the avatar stream and keep chat and approvals reachable. Camera starts off. Turning it on shares video with Atmee and shows the mirrored preview inside the lower-right corner. Turning it off stops the local track and removes it from the room. When the browser blocks incoming sound, show Enable sound below the call controls.
- Why: Camera sharing is explicit, and the user can restore sound in the call.
- Evidence: The [video browser journey](../test/chat-workspace/atmee.spec.ts) verifies audio playback, portrait and landscape framing, opt-in publication, and camera teardown.

### UI-video-composer Open video calls from chat

- Date: 2026-11-06
- Decision: Put an unfilled camera icon with a 44 px touch target beside the composer’s primary action in individual chats. Settings only selects the avatar and explains that a call shares a few recent messages with Atmee.
- Why: The owner starts video where they are already talking to the Pebble. Recent context is automatic.
- Evidence: The [video browser journey](../test/chat-workspace/atmee.spec.ts) checks placement, touch size, the setup fallback, and delivery to the avatar.

### UI-atmee-character-creation Review the character before sending it

- Date: 2026-11-06
- Decision: Open a compact inline form in Voice → Video with a portrait, a voice style, and an editable name and description. Use shared fields and one explicit creation action. Explain the provider transfer and possible credit use beside that action.
- Why: The owner can build a character from their existing Pebble without uploading a recording or handing over a full profile.
- Evidence: The [browser journey](../test/chat-workspace/atmee.spec.ts) checks the prefill, reviewed payload, asynchronous status, and character selection.

### UI-owner-login-error Show sign-in errors in the form

- Date: 2026-11-06
- Decision: Put the shared destructive Alert beside the sign-in action and associate it with the password field. Use one message for an incorrect username or password and leave the form available for retry.
- Why: A rejected sign-in needs to explain the failure while preserving the user's next attempt.
- Evidence: The [sign-in journey](../test/chat-workspace/owner-login.spec.ts) checks the actual rejection shape, alert placement, and retry control on desktop and phone.

### UI-sidebar-resize Let the panel own the sidebar width

- Date: 2026-11-06
- Decision: The resizable panel owns the sidebar width at every desktop breakpoint. Its content fills the panel. Keep a thin divider with a wider pointer target and keyboard resizing.
- Why: A fixed-width child can hide the effect of a working resize handle.
- Evidence: The [sidebar journey](../test/chat-workspace/interface-preferences.spec.ts) drags the visible rail at 1,100px and checks saved width and keyboard resizing.

### Voice provider setup feedback

- Decision: Show all available ElevenLabs voices in the voice picker, with a retryable catalog error next to the field. Use the same private Atmee key card in Connections and a Pebble’s Video settings.
- Why: A provider request can fail independently of a saved selection. Key errors need to be visible where the owner enters the key, and a confirmed save should immediately unlock the character controls.
- Evidence: The ElevenLabs browser journey retries a catalog failure and selects a returned voice and plays its recorded sample without a call. Atmee browser and native owner journeys exercise a rejected key, a confirmed save, and character selection.

### Atmee video avatar setup

- Decision: Use a portrait picker, a voice choice with playable samples, and a separate review of the profile prepared from Hermes.
- Why: Choosing a portrait should look like choosing media. The owner should hear and select a voice before creating an avatar, and see which profile text Atmee receives.
- Evidence: The desktop and phone avatar journey selects the second sample and requires profile review. The native owner journey reads an isolated SOUL file, then creates and selects the avatar using the chosen sample.

### Atmee avatar requirements and voice recovery

- Decision: Explain the outstanding step next to Create video avatar. Show the provider’s safe reason when voice design fails and offer a recording as a separate voice source.
- Why: A photo and a voice description do not provide the audio Atmee needs for a video avatar. A provider outage should leave a usable way to finish the form.
- Evidence: Browser and plugin tests cover failed design, selecting a recording, reviewing the profile, and submitting through the upload route.

### UI-chat-bubble-colors Chat bubble color preference

- Date: 2026-11-06
- Decision: General settings offers Pebble color and Neutral for chat bubbles. Pebble color is the default. Neutral uses the current theme’s muted surface and foreground. Store this choice and Appearance in the owner's Hermes presentation settings. Cache the last choice in the browser for startup. Import an explicit local choice only when the corresponding shared field is unset. System resolves to each device’s light or dark mode. Keep panel widths, panel state, drafts and last-opened chats local. Use the existing Item and Select controls.
- Why: The owner can choose agent colors or a neutral conversation surface that follows light, dark and system appearance.
- Evidence: The interface preference browser journey checks both themes, reload persistence, startup application and updates across isolated browser profiles on desktop, iPhone and Android layouts.

### UI-sidebar-unread-navigation Surface unread chats outside the visible list

- Date: 2026-11-07
- Decision: Show blue unread jump buttons at the list edges, using the shared Button. Scroll to the nearest unread chat or collapsed section, respect reduced motion and deduplicate visible chat placements.
- Why: A blue row dot is not discoverable after it scrolls outside the sidebar. Jumping to it preserves the current conversation and read state.
- Evidence: Production browser checks cover desktop, iPhone, Android, both themes, live unread changes and installed-page scrolling. Physical iPhone behavior remains separate from browser emulation.

### UI-composer-video-space Give typing priority over starting a video call

- Date: 2026-11-07
- Decision: Hide the video-call icon while the message field contains text, including restored drafts. Restore it on clearing or sending. Keep the send action in its existing position.
- Why: Typing needs the available composer width; the video control is useful when the field is empty.
- Evidence: The [composer video journey](../test/chat-workspace/composer-video.spec.ts) checks field width, restored drafts, clearing, sending and phone newlines.

### UI-startup-welcome Wait for the real Main Pebble and animate its greeting

- Date: 2026-11-07
- Decision: Supersede the fallback and progress-line portions of UI-startup-pebble and UI-startup-no-role-badge. Keep the loading space empty until the saved Main Pebble shape/color are known, then fade it in without a role badge. Use a loading-only greeting with side glances, blinks and a gentle hop instead of a progress line. Respect reduced motion and the existing background/offscreen scheduler suspension.
- Why: Swapping a default purple shape for a personal one looks unfinished. The personal animation can communicate loading without a second indicator.
- Evidence: The [startup journeys](../test/chat-workspace/startup.spec.ts) hold authentication, connection and chat opening separately, verify no placeholder or progress line, check the saved appearance, fade and reduced motion, then restore the conversation. The portable pose tests verify both gaze directions, blinking and bounded hops.

### UI-agent-name-accents Preserve names and fold only search comparisons

- Date: 2026-11-07
- Decision: Show native display names verbatim in the existing-agent picker. Search compares both names and internal profile IDs without accents or case differences; never rewrite a label or ID for matching.
- Why: Names such as Öykü should retain their spelling while remaining easy to find on any keyboard.
- Evidence: The [agent-name search journey](../test/chat-workspace/agent-name-search.spec.ts) searches an opaque profile ID by accented, unaccented, uppercase and decomposed name variants and verifies the setup Name field.

### UI-chat-photo-badge-anchor Center the Main badge on the photo edge

- Date: 2026-11-07
- Decision: Share the pinned-photo edge rule with the Main badge in the chat header. Its center lies on the lower-right circumference, matching the active indicator's lower-left geometry. Use the chat background around the header badge.
- Why: The old header inherited a shape-avatar inset, placing the Main badge over the photo while the active dot already used the correct circular anchor.
- Evidence: The [unread/photo badge journey](../test/chat-workspace/unread.spec.ts) checks both centers against the actual photo radius, their alignment and separation, and the idle header on desktop, iPhone and Android in both themes. The added assertion fails against preview.16.

### UI-single-avatar-badge One badge slot for role, work and unread state

- Date: 2026-11-07
- Decision: Supersede the simultaneous role/activity badges in UI-chat-photo-badge-anchor. Every avatar has at most one badge: unread blue pulse first, then a blue working pulse for thinking/working turns, otherwise the Main Pebble star. Use the same lower-right slot for both photo and shape avatars. Photos own a square aspect ratio and share the exact circular edge anchor in every context. Each context sets one badge diameter for all states so changing between a star and pulse does not resize or shift the badge. The live details avatar receives the same activity state as the chat header and pins. Remove the legacy gray photo dot and its styles.
- Why: Independent photo-status rendering produced an extra gray dot alongside the existing star or blue pulse. One shared component and one mutually exclusive badge choice prevent stacked indicators.
- Evidence: The [photo badge journey](../test/chat-workspace/unread.spec.ts) verifies one badge in the header and pin during work, blue pulse semantics, no gray dot, restored idle star and photo-edge geometry in both themes on desktop and phones. Sidebar unread navigation still uses the actual unread state, so a working pulse alone does not create an unread jump.

### UI-section-collapse-motion Keep section headings still while contents collapse

- Date: 2026-11-07
- Decision: Animate section contents by height and section rearrangement by position only. Contain child margins with a flow-root section so removing the closed body does not change the heading's layout at the final frame.
- Why: Size projection on the entire section and a collapsing final-child margin caused a small heading jump when the body disappeared.
- Evidence: The [section motion journey](../test/chat-workspace/section-motion.spec.ts) samples rendered label position and height through closing, then uses rapid pointer/touch toggles and opens a chat. It reproduces a heading movement on preview.17. The reported one-off Hermes disconnect remains unconfirmed; no connection fix is claimed from a fixture test.

### UI-group-count-bubble Make additional group members readable

- Date: 2026-11-07
- Decision: Use the shared Badge for the group portrait's +N count, with bold text at least 12px, at least 20px height and the neutral primary/primary-foreground theme pair. It is a light bubble with dark text in dark mode and the inverse in light mode. Keep the full member total in the portrait's accessible label.
- Why: Thin 9px muted text disappeared into overlapping avatars.
- Evidence: The [group count journey](../test/chat-workspace/group-count.spec.ts) checks 12 members render +7, actual bold type, minimum size and contrast above 7:1 in both themes on desktop and phones, with settled screenshots.

### UI-sidebar-preview Readable message summaries

- Date: 2026-11-07
- Decision: Use one bounded, cached Markdown-to-text projection for agent and group bylines. Keep readable prose, link labels and accents; remove formatting controls and link destinations. Summarize code/script blocks as “Code snippet” and photos as “Photo”. Never mount Markdown or HTML in a sidebar row. Preserve full message content in chat.
- Why: A one-line navigation preview should help identify a conversation without exposing raw formatting or a wall of code.
- Evidence: Parser tests cover headings, emphasis, lists, tables, inline code, fenced code, scripts, links and shared photos. The sidebar preview journey checks the production rows on desktop and phones in both themes.

### UI-shared-app-title Owner-local sidebar title

- Date: 2026-11-07
- Decision: General settings has one App title field and Save action using the shared Input, Label, Button and Item. Store it in Hermes presentation settings, with its own revision, and include it in the normal workspace snapshot. Update the sidebar wordmark across devices without changing the product name elsewhere. Default to Pebble Crew. Preserve dirty text when another device changes the saved title, and constrain long wordmarks so header actions keep their space.
- Why: A custom title belongs to this installation, with independently editable fields for appearance and chat bubbles, separate from agent profiles and pin ordering.
- Evidence: Native presentation checks cover persistence, idempotent receipts, stale revisions, input bounds and no profile writes. Desktop/phone journeys cover saving, reloading, another device and retained unsaved text.

### UI-avatar-status-colors One semantic status circle everywhere

- Date: 2026-11-07
- Decision: Supersede the working-blue rule in UI-single-avatar-badge. Gold means input is needed, blue means unread messages, and green means active work. Idle pebbles have no status dot; the Main star may occupy the idle slot. Never show a gray status. Resolve one badge per avatar in this order: attention, unread, active, Main role. Compute one presence per agent for the sidebar, chat header and details. In the open chat, show active work ahead of unread until the reply settles. Keep the underlying unread state for later display. Sidebar rows use the avatar badge, including shortcuts; no separate far-right message dot. Native shape decoration cannot add another attention/done badge. A gold sidebar jump reveals an offscreen pending approval, with the same interaction as unread navigation. Collapse headings retain pending indicators for their hidden children. Gold takes precedence when both jump types share an edge. Use one observer/scheduled measurement for both signals.
- Why: Status needs the same meaning, anchor and priority wherever a pebble appears. Pending decisions must remain discoverable even when their conversation is offscreen or collapsed.
- Evidence: The shared status resolver, approval-state and unread browser journeys cover transitions, badge count, header/pin/details, row placement and offscreen navigation in both themes on desktop and phones.

### UI-group-portrait-separation Distinct member avatars

- Date: 2026-11-07
- Decision: Increase the group portrait from 36px to 44px and its front member from 20px to 24px. Give each photo a 2px circular separator and each shape an equivalent separator following its silhouette. Preserve the bounded five-member composition, bold +N bubble, and animation of only the front face.
- Why: Overlapping faces need visible separation to remain recognizable instead of merging into a single shape.
- Evidence: Group portrait journeys inspect member sizing, silhouette strokes, circular photo outlines and settled light/dark screenshots on desktop and phones.

### UI-public-work-captions Contextual progress without invented thoughts

- Date: 2026-11-07
- Decision: Keep the existing shared TraceLine/TraceTitle shimmer as a single stable activity line. Start briefly with Thinking, then show a real action. Tool completion moves to reviewing its results instead of resetting to Thinking. Keep useful captions while other tool calls finish, and remove the caption as the reply begins. Never add Writing or Finishing once the reply is visible. Agents may use the session-bound pebble_progress tool to choose natural, conversation-specific public captions. Those captions persist through intervening tool lifecycle events and clear on the reply or a new conversation. Do not derive them from hidden reasoning or copy raw commands, tool names, arguments or process output into the line. Progress-only tool records are omitted from visible messages; native tool auditing and raw history coverage are preserved.
- Why: The status line should explain what the owner is waiting for, using the same agent's context and voice. An automatic Thinking reset erases useful information, and a separate model would add cost and make up progress.
- Evidence: Public-caption and live-feedback journeys check actual-action labels, an agent caption across tool calls, private diagnostic exclusion, stable line height and removal when text arrives. Native checks exercise real deferred discovery with catalog listings off and a saved tool selection in disposable homes on both supported Hermes builds. The plugin tool verifies its enrolled caller and current live session before emitting the existing status.update event; it cannot select another agent or conversation.

### UI-section-insertion Reorder sections between their peers

- Date: 2026-11-07
- Decision: A dragged section uses a 40px insertion gap between whole sections, including collapsed or empty sections and the final position. Animate the spacing using the shared panel timing; reduced motion settles immediately. Only the source is dimmed. Conversation placement keeps its distinct row/container targets. Do not save a hover preview or a cancelled drag.
- Why: A container outline suggests nesting the dragged section inside another section, which is not a valid operation.
- Evidence: The [section reorder journeys](../test/chat-workspace/section-reorder.spec.ts) exercise native desktop dragging, first/middle/last positions, cancellation, reload persistence and independent pebble placement. Phone projects drive the same production handlers with native drag events.

### UI-work-caption-continuation Preserve progress after interim replies

- Date: 2026-11-07
- Decision: Pebble Crew's dedicated Hermes child always receives lifecycle events, independently of terminal tool-progress preferences. Streaming text temporarily hides the caption without discarding the agent's current public work context. Real tool activity restores it; turn completion clears it. Ask agents to name the current subject and update captions when they resume work.
- Why: Terminal tool-progress off suppressed all ordinary activity events, and clearing the work context for each text chunk lost the caption after an interim message. The previous test stopped before exercising that continuation.
- Evidence: The [caption browser journeys](../test/chat-workspace/public-captions.spec.ts) stream an interim reply then resume tools and public captions. The [native fixture](../scripts/fixture/progress_smoke.py) uses terminal progress off, deferred tool discovery and an interim reply, verifies later lifecycle events, checks the unchanged terminal display preference, and hashes the persona files.

### UI-history-continuation Load the conversation as the reader scrolls back

- Date: 2026-11-07
- Decision: A deliberate upward wheel, touch or keyboard scroll near the start loads earlier native history. Keep the existing button as an alternative. Prepend with the visible native row anchored. Fill a bounded window through activity-only pages. Keep resolved receipts within the loaded time window; pending input remains reachable regardless of that window.
- Why: Recent-first loading previously required a separate button click, while older receipt cards made the window look like the complete history. Native read-only projection still returned the older user and assistant text.
- Evidence: The [history window journeys](../test/chat-workspace/history-window.spec.ts) hold the response, scroll back through an activity-only page, and check the unchanged anchor and draft. The transcript window unit check keeps pending cards visible.

### UI-conversation-memory Retain bounded inactive agent conversations

- Date: 2026-11-07
- Decision: Keep up to eight inactive agent views with a 6 MiB estimated data budget in memory. Retain loaded messages, stream projection, history cursor and scroll position; leave drafts in their existing owner-scoped store. Restore the view before the network response. Revalidate with the current binding's lightweight snapshot, reopening only when the binding changed. Send waits for validation. Clear the cache on disconnect or owner/workspace change. Do not keep hidden chat trees mounted or persist transcripts in browser storage.
- Why: Each agent switch previously waited for a full native open and discarded the already loaded view. A bounded data cache gives immediate continuity without retaining every screen or treating cached data as server authority.
- Evidence: [Cache unit checks](../apps/web/src/chat/conversation-memory.test.ts) cover eviction, oversize entries, profile mismatch and owner isolation. The [warm browser journey](../test/chat-workspace/conversation-memory.spec.ts) holds the server response and checks cached messages, draft, scroll and later catch-up without another full open.

### UI-model-picker-composition Compose the picker from shared controls

- Date: 2026-11-07
- Decision: Use the shared top-anchored content Dialog, padded search CommandInput, neutral CommandItem rows, compact provider counts, and shared Alert/DialogFooter for model-switch confirmation. Reserve the provider navigation row so its controls do not jump. Keep the full current model identifier visible and provider/model lists separate. Wrap long identifiers instead of clipping distinguishing suffixes. Both /model and /models open this picker. Focus search on desktop after the catalog arrives; focus the dialog on phones so the keyboard opens only when search is tapped. Put keyboard focus on Cancel for an additional confirmation.
- Why: The previous composition nested a default command panel inside a padded dialog and left search, rows, navigation and confirmation with mismatched spacing.
- Evidence: The [picker design journeys](../test/chat-workspace/model-picker-design.spec.ts) cover light/dark padding, current selection, provider navigation, stable header position and search. The existing [command journey](../test/chat-workspace/commands.spec.ts) covers native selection/confirmation and inline results.

### UI-media-touch-dismiss Dismiss photo backdrops on the first tap

- Date: 2026-11-07
- Decision: Recognize a completed one-finger backdrop tap directly from touch events, allowing up to 8 CSS pixels of finger movement. Do not depend on a synthesized click after the zoom surface handles touch movement. A drag, pinch, cancelled touch or touch beginning on the media must keep the viewer open. Preserve the close button and desktop click behavior.
- Why: The zoom handler can cancel the compatibility click after even a tiny finger movement. The previous backdrop click handler therefore ignored a natural tap. Existing phone checks exercised the close button and idealized taps, missing this path.
- Evidence: The [photo viewer journeys](../test/chat-workspace/image-viewer.spec.ts) cover one-tap close and reopen, backdrop taps, slight finger movement, gesture cancellation, pan and pinch. The slight-movement test fails on the previous production build in both phone browser projects.

### UI-document-diagrams Keep diagrams inside the document viewer

- Date: 2026-11-09
- Decision: Render Mermaid and Pele Markdown fences and standalone Mermaid files inside the existing document viewer. Load Pele on demand, show the rendered diagram as a local SVG image, and keep the source available. Wide diagrams scroll within their preview.
- Why: Shared plans can include diagrams that are hard to read as code. The viewer preserves the surrounding document, chat draft, and established attachment access rules.
- Evidence: The [document viewer journeys](../test/chat-workspace/documents.spec.ts) open a fenced diagram, a shared diagram file, and a diagram from the Library on desktop and phone projects.

### UI-document-resize Resize the desktop document viewer

- Date: 2026-11-09
- Decision: Give the document dock a draggable divider with arrow keys and double-click reset. Remember its width separately from navigation and constrain it to the space available beside chat. Phones retain a full-width viewer. Diagrams adapt to the new width after resizing settles.
- Why: Wider diagrams need more room than the fixed details dock gives them. Resizing should preserve the open document and chat.
- Evidence: The [document viewer journeys](../test/chat-workspace/documents.spec.ts) drag the divider, resize from the keyboard, reopen at the chosen width, reset to default, and check that the phone viewer has no divider.

### UI-document-full-page Expand a document across the workspace

- Date: 2026-11-09
- Decision: Use a header toggle to expand the open document across the workspace. Keep the same reader and return to its saved dock width from the header or Escape. The phone viewer already fills the available page.
- Why: Charts and maps can need the entire viewport. The same reader preserves the open document and its source disclosure when changing views.
- Evidence: The [document viewer journeys](../test/chat-workspace/documents.spec.ts) verify full viewport bounds, preserved reader state, sidebar width on return, and Escape.

### UI-hermes-status-dot Show connection status as one dot

- Date: 2026-11-09
- Decision: Use a green dot for the connected Hermes bridge and a gray dot while reconnecting. Put the status text in the dot's accessible label and tooltip. Hover, focus, or tap reveals the tooltip.
- Why: The status stays visible without a permanent label taking space in the sidebar footer.
- Evidence: Desktop and phone checks cover dot color, tooltip access, and the reconnecting state.

### UI-composer-message-type Compact draft typography

- Date: 2026-11-09
- Decision: Preserve the transcript’s own body type at every viewport size. Match the draft to the transcript’s font family, weight and size, with tighter line spacing. Keep the 16 px input minimum on narrow layouts and short touch viewports. Preserve 44 px touch targets. Center the attachment and primary buttons vertically in the one-line bar. As the draft grows upward, keep both buttons on the same fixed bottom row. This applies to explicit line breaks and wrapped lines. Keep the same positions when the draft shrinks back.
- Why: The composer should leave space for the conversation. Keeping the touch input at 16 px avoids the iPhone focus zoom that previously disrupted the layout.
- Evidence: The [typography browser check](../test/chat-workspace/message-typography.spec.ts) checks the draft and its actual sent bubble, preserves the 14 px transcript on wide touch screens, and exercises multiline growth. The [composer control check](../test/chat-workspace/composer-entry.spec.ts) checks both circles against the one-line bar center and asserts that their positions and the lower edge stay fixed while typing, wrapping, adding lines and clearing the draft, in both themes.

### UI-composer-send-receipt Unconfirmed sends stay drafts

- Date: 2026-11-09
- Decision: Show a temporary bubble during submission. On a failed or unconfirmed send, remove the temporary bubble, keep the draft or any newer text, and show delivery status. Display any message later returned in confirmed history. Keep retry manual when delivery is unknown.
- Why: A failed send can look successful when its temporary bubble stays in the transcript. The draft gives the user a way to recover their text.
- Evidence: The [send-recovery browser journey](../test/chat-workspace/connection-recovery.spec.ts) holds the send response, verifies the temporary bubble, then returns a failure and checks that the bubble disappears while the draft returns.

### UI-chat-follow-latest Keep following replies at the bottom

- Date: 2026-11-09
- Decision: Follow live and completed replies when the reader is at the bottom. Keep their place when they scroll up. An event at the last app-written offset remains app-owned after the animation settles. An offset change during layout or automatic following keeps the current reading mode unless a wheel, touch, keyboard or scrollbar gesture accompanies it. Latest messages resumes following.
- Why: Content growth can increase the distance to the bottom before a queued scroll event arrives. That event alone does not mean the reader moved.
- Evidence: The [message motion browser journeys](../test/chat-workspace/message-motion.spec.ts) check delayed events during layout growth, live and completed replies, manual scrolling and restoring the conversation after switching windows.

### UI-native-message-rewrites Keep one bubble per Hermes message

- Date: 2026-11-09
- Decision: Reconcile native chat messages by their Hermes message UID when present. Keep the current numeric row address for reactions, and preserve the rendered bubble identity through send acknowledgements and history rewrites. Older Hermes messages without a UID still use their row address.
- Why: Hermes can replace the database row while retaining the same message UID. Two sends with identical text still have separate identities.
- Evidence: The [send while working browser journey](../test/chat-workspace/send-while-working.spec.ts) submits once and confirms a rewritten row appears once. The [native history fixture](../scripts/fixture/history_smoke.py) verifies the UID in the receipt and the rewritten history.

### UI-photo-sizes Show smaller photo copies and shape stacks by photo

- Date: 2026-11-14
- Decision: Chat bubbles show a copy at most 1280 px on its longer edge. Viewer thumbnails, Library tiles and the back cards of a stack use 360 px copies. The owner host makes, rotates and caches these copies. The viewer shows the chat copy at once and loads the original only for the open photo. Saving always uses the original. A stack card is wide, tall or square to match its top photo.
- Why: Loading every original made chats, stacks and the thumbnail row slow, and wide photos were cropped into tall cards.
- Evidence: The [photo browser check](../test/chat-workspace/photo-gallery.spec.ts) records each requested size on desktop, iPhone and Android. It verifies that no original loads before viewing and that only the open photo's original loads, and it measures wide and tall stack cards. The [plugin test](../test/plugin/test_media.py) verifies resized dimensions, EXIF rotation and a single read of the original.

### UI-message-alerts Alert each device about new messages while the app is closed

- Date: 2026-11-19
- Decision: General settings has one Message alerts switch per device. On iPhone and iPad in Safari it says to add Pebble Crew to the Home Screen first. The owner host keeps the signing key and the device list, encrypts each alert for its device, and sends "New message from Pebble name", never the reply text, only while no Pebble Crew window is in view on any device, so a chat open on the desktop keeps the phone quiet. Tapping an alert opens that Pebble's chat. An alert and the unread dot mean a message the Pebble sent: its final visible reply. Tool steps, background prompts, the owner's own messages and silent turns never count. In a group chat the unread dot means a Pebble's message; system, activity and settlement events never count.
- Why: The owner wants to hear about replies without keeping the app open, and the alert content should stay unreadable to the push service.
- Evidence: The [alerts browser check](../test/chat-workspace/message-alerts.spec.ts) turns alerts on and off, refuses a rejected device, reports app visibility and opens chats from alerts on desktop, iPhone and Android. The [service worker test](../apps/web/src/notifications/service-worker-alerts.test.ts) covers display and taps. The [plugin test](../test/plugin/test_web_push.py) decrypts alerts as a device would and covers in-view suppression, owner messages, silent turns and withdrawn devices. The [reply cursor test](../test/plugin/test_reply_cursor.py) checks real Hermes storage so only a Pebble's final replies move the unread mark. The [group unread test](../test/plugin/test_room_unread.py) checks a real Hermes room store so only Pebble messages move a group chat's unread mark.

### UI-video-calls-hidden Offer no video calls

- Date: 2026-11-28
- Decision: Video calls are discontinued. Settings → Connections has no Atmee key card, a Pebble's Voice tab has no video avatar section, and chat has no video-call control or surface. A saved video call reads "Call ended" with the phone icon. This supersedes UI-video-self-view, UI-video-composer, UI-composer-video-space and UI-atmee-character-creation. Saved keys, avatars and call records stay untouched on the owner host.
- Why: The owner dropped video calls and asked for every entry point to be hidden.
- Evidence: The [hidden video browser check](../test/chat-workspace/video-calls-hidden.spec.ts) runs against a host that still advertises Atmee setup. It checks the transcript, the Voice tab and Connections for any video or Atmee entry. Restoring the Connections key card, the Voice-tab section or the "Video call ended" label each turns it red.

### UI-ollama-model-groups Group Ollama providers in the model picker

- Date: 2026-11-28
- Decision: The model picker shows Ollama and Olares providers as two rows, Ollama Cloud and Ollama Local. A provider id ending in -cloud or :cloud is Cloud; the rest of that family is Local, ignoring a custom: prefix. Other providers keep their own rows. A model offered by several providers in one group appears once, and the first provider in Hermes's order serves it. Choosing a grouped model selects it through the provider it came from.
- Why: The owner runs the same models through several Ollama and Olares endpoints, and separate rows per endpoint made the picker hard to scan.
- Evidence: The [grouping unit test](../apps/web/src/chat/model-groups.test.ts) covers Cloud and Local grouping, passthrough, routing, deduplication and labels. Breaking the cloud rule, the routing, the deduplication or the first-provider rule turns it red.

### UI-owner-model-group-rules Let an owner file refine the Ollama groups

- Date: 2026-11-28
- Decision: The bridge reads an optional `model-groups.json` from the owner's private bot-web data folder and returns it with the model options. It can merge spellings of one model into a single entry under a chosen group, hide models from a group, prefer a provider when several offer the same model, and mark the merged group current when the current model is a merged spelling. Without a valid file the picker keeps UI-ollama-model-groups unchanged.
- Why: The owner needs model-specific grouping rules without placing their model names in the public repository.
- Evidence: The [grouping unit test](../apps/web/src/chat/model-groups.test.ts) covers each rule with synthetic names and the unchanged behavior without rules. The [bridge test](../test/plugin/test_commands.py) returns a valid file and ignores missing, malformed or unsafe files. Breaking any rule or the bridge validation turns them red.

### UI-request-cards Approve sibling requests independently and clear dismissed ones

- Date: 2026-12-04
- Decision: Revise the resolved-receipt part of UI-chat-controls for management requests. Approving one card never strands the others: a role update or hide rebinds to the current workspace at decision time and stays blocked only when its own target, manager or role changed. A card the server cannot run shows its reason and a single Dismiss button instead of a disabled Approve. Denied, dismissed and withdrawn cards leave the chat; approved and failed ones keep their compact receipt. A Pebble can withdraw its own pending card.
- Why: A Pebble sent 13 role cards at once. Approving the first made the other 12 permanently greyed out, and cards the Pebble said it had withdrawn stayed on screen, so the owner could neither approve nor clear them.
- Evidence: The [request card browser check](../test/chat-workspace/conversation-cards.spec.ts) approves several cards in a row, dismisses a blocked card and removes denied and withdrawn ones. The [batch request test](../test/plugin/test_request_batch.py) approves sibling role updates, keeps a changed target blocked and proves only the requesting Pebble can withdraw. Restoring the global revision check or the receipts turns them red.

### UI-alerts-without-content Keep message text out of alerts

- Date: 2026-12-04
- Decision: A message alert says "New message from Pebble name" and never includes the reply. Opening it shows the message in the app.
- Why: Web Push encryption is fixed to P-256 key agreement and AES-128 and alerts pass through Apple and Google push services, so message text in alerts is exposed to future quantum decryption ([PQC audit](security/pqc-audit-2026-12-04.md)).
- Evidence: The [plugin test](../test/plugin/test_web_push.py) decrypts alerts as a device would and checks that the reply text is absent.

### UI-touch-hold-drag Drag sidebar sections and rows after a touch hold

- Date: 2026-12-13
- Decision: Revise UI-sidebar-hold-options for touch. A hold lifts the section header or row and opens its options menu. Moving the same finger afterwards closes the menu and drags a lifted copy that follows the finger; the source dims, the list scrolls near its edges, and the same insertion gap and row edges as desktop show the target. Releasing saves; a cancelled touch saves nothing. Movement before the hold still scrolls. Native HTML drag stays for mouse and trackpad and is not offered on touch-only devices.
- Why: Phones never start a native drag from a moving finger (it scrolls), and a stationary hold opens the menu, so on iPhone sections and rows could not be reordered at all.
- Evidence: The [phone sidebar checks](../test/mobile/sidebar.spec.ts) drive trusted touch sequences: hold then drag a section and a row, save once per release, and cancel without a save. The existing desktop [section reorder journeys](../test/chat-workspace/section-reorder.spec.ts) still pass through the shared drag state.

### UI-startup-parallel Load the app while sign-in is checked

- Date: 2026-12-13
- Decision: The page entry holds only the startup screen and sign-in forms. It asks for instance status and the session together, starts the app download at the same time, and fetches the first bridge ticket while that download finishes. The startup screen stays up until the app is ready, so nothing new appears on screen. Each startup stage is recorded as a `pebble:` performance measure with one summary line in the console, and bridge responses carry their duration in Server-Timing. While the event stream is live, the roster is re-read every 30 seconds instead of 5, because the bridge already announces changes.
- Why: Startup ran as a chain: about 440 KB of compressed script, then status, then session, then the ticket. The owner wanted a faster open, and the slow step could not be found without timings.
- Evidence: The [startup browser checks](../test/chat-workspace/startup.spec.ts), [sign-in check](../test/chat-workspace/owner-login.spec.ts) and recovery checks pass unchanged. The [timing unit test](../apps/web/src/startup/timing.test.ts) and [roster test](../apps/web/src/chat/roster.test.ts) turn red when a stage is re-marked or live polling stays at 5 seconds.

### UI-brand-swoosh A calm purple swoosh on a near-black base

- Date: 2026-12-13
- Decision: Every theme value lives in one platform-neutral file, `design/tokens.json`, split into dark and light where they differ. `npm run tokens` writes `ui/tokens.css` from it and `check:ui` fails when that file or the startup background copies are stale; `foundation.css` keeps only aliases and Tailwind mappings. Values follow the approved redesign mockups: a black dark theme and a cool white light theme. One shared `Swoosh` layer draws a blurred deep-purple ribbon through the sidebar and faintly behind the conversation, drifting very slowly and standing still under reduced motion. Owner messages use the `owner` bubble variant: neutral by default (charcoal in dark, black in light), with the Pebble color as an option in Settings. Selection, focus and controls stay neutral.
- Why: The owner approved mockups built from reference screens: an all-black, minimal chat mood with one calm purple accent, neutral chat bubbles by default and a very slow drift. The native Mac and iOS app will read the same token file later, so values cannot live only in CSS.
- Evidence: The [workbench check](../test/system-workbench/foundation.spec.ts) reads the live tokens and asserts the swoosh is decorative. The [chat bubble check](../test/chat-workspace/interface-preferences.spec.ts) proves bubbles start neutral and still switch to the Pebble color and back. Editing `tokens.css` by hand or changing the startup theme color makes `check:ui` fail. The [design-kit capture](../test/design-kit/screens.spec.ts) records the real app on desktop and phone in both themes. Installed-iPhone checks are still pending.

### UI-design-system-source DESIGN.md governs design decisions

- Date: 2026-12-13
- Decision: [DESIGN.md](../DESIGN.md) is the source of truth for principles, color, swoosh, type, shape, glass, icons, components, interaction patterns, motion and layouts. `design/tokens.json` now also holds glass, pebble bubble, spring, gesture, chat time-gap and swoosh geometry tokens. `Swoosh` reads its geometry and stroke widths from the tokens. `npm run tokens` also writes the [reference page](design/index.html), which shows every token in both themes with live examples, the approved screens and the app icon; `check:ui` fails when it is stale. The app icon is now a white pebble on black that bleeds off the left and bottom edges, with the app's rail swoosh behind it.
- Why: The owner asked for a written design system and a reference page that all future design decisions follow, not only screenshots, and approved the new icon.
- Evidence: Hand-editing `docs/design/index.html` or changing a token without regenerating makes `check:ui` fail. The [workbench check](../test/system-workbench/foundation.spec.ts) still proves the swoosh is decorative after the geometry moved into tokens. The PWA and Apple touch icons are rendered by `scripts/build-app-icons.mjs` from the new SVG.

### UI-component-library DESIGN.md documents every part of the app

- Date: 2026-12-13
- Decision: The design system now includes a component library in `design/components/*.md`, with 65 entries in 8 groups (navigation, controls, lists, chat, surfaces, states, identity, screens). Each entry lists its source files, anatomy, states, light and dark, phone and desktop, motion, do and don't. A live example in `design/examples/<id>.html` renders in both themes on the [reference page](design/index.html). The page's styles moved to `scripts/design-system/reference.css`.
- Why: The owner said the first docs didn't cover enough of the app (sidebar, toggles, the kinds of lists like the media library) and asked for every part to be documented before the rollout.
- Evidence: `npm run tokens` throws when an entry is missing a required field, repeats an id, names a source file that doesn't exist, or has an example without an entry, so `check:ui` fails. The desktop voice check now opts into Pebble-colored bubbles, since neutral is the default.

### UI-search-pebbles-first Search finds pebbles first, then content

- Date: 2026-12-13
- Decision: Search filters pebbles and crews by name and role on the device with every keystroke, puts those matches at the top with the first one selected, and fills in server content results (messages, files, routines) below after a short pause. When no pebble matches, content results take the whole list. The wordmark is always the shipped, hand-picked Caprasimo file, and the reference page now embeds it instead of falling back to another serif. After each release the owner reviews it live and asks for adjustments one at a time, each changing DESIGN.md and the app together.
- Why: The owner has many pebbles and wants search to work like the reference: one or two keystrokes to any chat, with content search as the fallback. The reference page showed the wordmark in a fallback serif, which looked like a font change.
- Evidence: DESIGN.md section 8, the search entries in `design/components/`, and the search example on the reference page describe the pebbles-first order. The app change follows in its own PR with browser checks.

### UI-motion-foundation One source for motion timing and the long-press

- Date: 2026-12-13
- Decision: Every motion timing comes from `design/tokens.json` through `ui/motion.ts`: `spring(name)` for anything that moves, `fade(name)` for fades and color, and `useTransitions()`, which makes movement instant under Reduce Motion. Sidebar, section and task-card reflow use the gentle spring, the details panel and new messages use the smooth spring, the activity caption fades over `motion-hover`, and image and org-chart zoom use `motion-overlay`. `check:ui` rejects literal durations, easings and spring constants elsewhere. The touch long-press is the shared `useLongPress` hook. `ContextActions` uses it and hold-drag still takes over after the lift, and message actions will reuse it. The hold now fires at `gesture.long-press-ms` (350 ms, was 450 ms).
- Why: The owner wants motion to be a core part of the system, iOS-like and consistent. Seven places had their own timings, and the next chat work needs the same long-press on messages.
- Evidence: The [motion unit test](../apps/web/src/ui/motion.test.ts) turns red when a duration is converted wrongly. Putting a literal duration back in `Transcript.tsx` makes `check:ui` fail. The existing [phone sidebar hold checks](../test/mobile/sidebar.spec.ts), [section reorder journeys](../test/chat-workspace/section-reorder.spec.ts) and transcript motion checks pass on the shared hook and the springs.

### UI-search-pebbles-first-app Search in the app finds pebbles first

- Date: 2026-12-13
- Decision: The search palette and the phone search sheet now match pebbles and crews on the device (`chat/search-roster.ts`) with each keystroke. Name prefixes rank first, then other words in the name, then role words, then substrings. Matches show in a "Pebbles" group above the content results, with the first one selected, so Enter opens that chat. Content results from `search.query` follow under "More results", without the pebbles and crews already shown. When no pebble matches, content results stand alone. The server search, its debounce and the result preview are unchanged.
- Why: The owner has many pebbles and asked for search to work like the reference: one or two letters to any chat, with content search as the fallback (`UI-search-pebbles-first`).
- Evidence: The [search spec](../test/chat-workspace/search-pebbles-first.spec.ts) checks that pebble matches render while the server search is still running, that role titles match, that Enter opens the top pebble, and that a query with no pebble match shows content only. The [roster unit test](../apps/web/src/chat/search-roster.test.ts) covers ranking, accents, crews, roles and the hidden-pebble filter.

### UI-chat-time-markers Chat times only at the day's first message or after an hour of quiet

- Date: 2026-12-13
- Decision: The transcript no longer prints a day heading for each date. A centered time ("Today 9:41 AM", "Yesterday 6:02 PM", "Tue, Dec 8 10:15 AM", with the year only when it differs) shows before the day's first message and before any message that follows `chat.time-gap-minutes` (60) of quiet. Cards follow the same rule. Undated items never get a label. Each message keeps its exact time in its action row until the message menu carries it.
- Why: The owner approved a one-hour gap and asked for times only at the day's first message or after a long quiet gap.
- Evidence: The [chat times spec](../test/chat-workspace/chat-times.spec.ts) renders a day-old message, a same-day run with a 59-minute gap and one with a 61-minute gap, and expects exactly three labels in the right places. With the gap rule removed it finds two. The [unit test](../apps/web/src/chat/time-markers.test.ts) covers the day rollover, undated items and the label formats.

### UI-chat-new-divider NEW marks where unread pebble messages start

- Date: 2026-12-13
- Decision: The bridge snapshot now includes each chat's and crew's saved `read_cursor`. Messages carry a `position` that can be compared with it (the native row id, or the room seq). When a chat opens, `chat/unread-divider.ts` fixes the first pebble message past that position, and the transcript draws a thin `unread` line with NEW above it. The divider doesn't move while you read, and it goes away when you leave. Chats with a legacy count cursor show no divider.
- Why: The owner asked for a NEW divider before unread messages.
- Evidence: The [divider spec](../test/chat-workspace/unread-divider.spec.ts) opens a chat read up to row 20 and finds NEW above row 21. A read chat shows none. With the read position dropped, the first check fails. The [unit test](../apps/web/src/chat/unread-divider.test.ts) covers owner and tool rows and pending messages. The [bridge test](../test/plugin/test_presentation.py) checks that `read_cursor` follows the saved read position for chats and crews.

### UI-message-actions-reply Hover actions and the reply quote

- Date: 2026-12-13
- Decision: Each message's actions are react, Reply, and a ••• menu with Copy and the exact sent time (`chat/MessageActions.tsx`). The per-message time and the Copy button are gone from the row. On pointers that can hover, the row stays hidden until you hover or focus the message, or while its menu is open. On touch it stays visible until the long-press work replaces it. Reply puts a one-line quote (`chat/reply-quote.ts`) in a glass chip above the composer, sets the placeholder to "Reply…" and focuses the field. ✕ or Escape removes it. Sending puts it above your text as a Markdown quote. A failed send restores both the draft and the quote. Each quote belongs to one chat.
- Why: The owner's reference shows react, reply and ••• on hover. They chose the Grok-style quote chip in the composer, and messages are not threaded.
- Evidence: The [message actions spec](../test/chat-workspace/message-actions.spec.ts) checks the hidden-until-hover row, the order of the actions, the ••• menu, the quote chip and placeholder, Escape, and the sent text. With the quote left out of the sent text, it fails. The [unit test](../apps/web/src/chat/reply-quote.test.ts) covers the excerpt and the quote format. The transcript, live-feedback, mentions and tooltip checks now look for these actions instead of the old time and Copy button.

### UI-pebble-bubbles Pebble replies sit in the grey pebble bubble

- Date: 2026-12-13
- Decision: Pebble and crew-member messages use a new `pebble` bubble variant filled with `bubble-pebble` (a quiet grey in both themes), instead of the borderless full-width `ghost` layout. Like your bubbles, they take up to 80% of the width on desktop. On phones every bubble takes up to 85%. The Markdown response inside stays transparent, so code blocks and cards keep their own surfaces.
- Why: The owner approved mockups with black owner bubbles and grey pebble bubbles. DESIGN.md (Color, Chat) already names `bubble-pebble` for them.
- Evidence: The [transcript layout check](../test/chat-workspace/transcript-layout.spec.ts) expects the `pebble` variant and the `--bubble-pebble` fill. With the old `ghost` variant restored, it fails.

### UI-composer-call-send The call button morphs into Send, and the mic stays

- Date: 2026-12-13
- Decision: The composer's action spot shows the call button while the field is empty and morphs into the white Send circle as soon as you type. The old glyph fades over `motion-hover`, and the new one scales up from 0.6 over `motion-overlay` (instant under Reduce Motion). The dictation mic now stays beside the action while you type, instead of hiding. The `keepBeforeAction` switch, which only existed to keep the mic during dictation, is gone.
- Why: The owner's reference shows the mic still there while typing, with the call button turned into a white Send arrow.
- Evidence: The [dictation check](../test/chat-workspace/composer-dictation.spec.ts) now types and expects both Dictate and Send message. The morph timings come from motion tokens instead of a literal 120 ms.

### UI-chat-header-pill The chat header is a floating name pill

- Date: 2026-12-13
- Decision: The chat header bar is gone. The avatar and "Name · Role" sit in a centered glass pill that floats over the transcript (glass fill, hairline, `shadow-glass`, 20 px blur), and the whole pill opens and closes details, with a small chevron. The transcript pads its top so the first message clears the pill, and content scrolls under it. The pill's accessible name is its visible text plus "Show details" or "Hide details", so it matches what a voice-control user sees.
- Why: The approved mockups and the design system's chat header entry show a floating pill, not a bar.
- Evidence: The [chat header check](../test/chat-workspace/chat-header.spec.ts) (desktop and phone) checks the text, the blur, the round shape, centering, that the log starts under the pill, and that a click opens details. The phone keyboard check no longer reads the per-message time, which moved into the More menu in UI-message-actions-reply.

### UI-chat-header-stage The header pill floats below the call bar

- Date: 2026-12-13
- Decision: The header pill and the transcript share a `pc-chat-stage` that starts below the voice call bar, so the floating pill never covers a call's controls. The phone header check now asks that the pill itself is centered and holds its avatar and chevron, instead of centering the glyphs, because the pill's padding is uneven on purpose.
- Why: With UI-chat-header-pill the absolute header sat on top of the phone call bar and blocked Stop voice call.
- Evidence: The [phone voice check](../test/chat-workspace/voice.spec.ts) stops a call through the pill area again, and the [installed shell check](../test/mobile/installed-shell.spec.ts) passes at 440, 390 and 320 px.

### UI-message-focus Long-press and right-click open the message focus view

- Date: 2026-12-13
- Decision: A touch long-press (`gesture.long-press-ms`) or a desktop right-click on a bubble opens the focus view: a snapshot of the bubble lifts to `gesture.lift-scale`, the rest dims and blurs, the reaction strip ("React to message", 44 px targets, scrolls sideways on narrow phones) sits above, and Reply, Copy and the sent time sit below. It moves the bubble only as far as it must to keep both on screen. A right-click on selected text keeps the browser's menu. On touch the footer icon row is out of sight but stays in the accessibility tree and shows while focused, so screen readers keep every action. Bubbles turn off text selection and the system callout on touch so the press reaches the app.
- Why: The owner asked for reactions via long-press (right-click on desktop), and DESIGN.md forbids always-visible action rows. The lifted bubble is a DOM snapshot so images and documents in it do not load twice.
- Evidence: The [focus check](../test/chat-workspace/message-focus.spec.ts) runs on desktop and phone: placement above and below, Escape and backdrop close, reacting and Reply. Phone checks that used the footer row now use the [long-press driver](../test/chat-workspace/message-focus-driver.ts). Placement math has [unit tests](../apps/web/src/chat/message-focus.test.ts).

### UI-startup-brand-pebble The loading screen shows the flat brand pebble hopping eagerly

- Date: 2026-12-13
- Decision: Replaces UI-startup-pebble's use of the Main Pebble's shape and UI-startup-no-role-badge's Iris fallback. The loading screen always shows one flat brand pebble: the `foreground` ink with eyes in the `background` color, so white on black in dark and black on white in light, with no shading, color or badge. It shows from the first frame over the swoosh, which uses the sidebar's strength because nothing else is on screen. The `welcoming` mood becomes `eager`: one quick hop every 0.8 s with a stretch in the air and a squash on landing, still looking both ways and blinking. Reduce Motion holds it still.
- Why: The owner asked for a white-on-black or black-on-white pebble with no shading, the swoosh behind it, and the same animation bouncing faster, like it is eager.
- Evidence: The [startup journeys](../test/chat-workspace/startup.spec.ts) check the brand pebble from the first frame, the eager mood, the ink and eye colors against the theme, the swoosh, reduced motion and the restored chat, on desktop and phone in both themes. The [pose tests](../apps/web/src/avatar-lab/engine.test.ts) check hop height, squash and stretch.

### UI-release-1-review-fixes Follow-ups from the Release 1 reviews

- Date: 2026-12-13
- Decision: The NEW divider waits until the loaded history contains the read boundary (a message at or before the read position, or no earlier page) and starts over for every conversation, including an empty one in between. A code-only message quotes its code, and an empty quote reads "Message". A failed send brings its quote back only if no newer quote was picked. In the message focus view, Tab and Shift+Tab wrap through the choices like the arrows. The Startup rule now describes the brand pebble from UI-startup-brand-pebble.
- Why: Automated review found each case after the Release 1 PRs merged.
- Evidence: [divider unit tests](../apps/web/src/chat/unread-divider.test.ts), [reply quote unit tests](../apps/web/src/chat/reply-quote.test.ts) and the [focus check](../test/chat-workspace/message-focus.spec.ts).

### UI-chat-top-fade-entry-swoosh Fade messages under the header; sign-in gets the swoosh

- Date: 2026-12-14
- Decision: The chat stage draws a 112 px fading blur under the floating header (the page background at 82% with a 12 px blur, masked to transparent), so messages soften as they scroll beneath the pill, back and refresh buttons. The loading and sign-in pages share `EntryShell`, which puts the swoosh behind them at the sidebar's strength.
- Why: The post-deploy check of Release 1 on iPhone found sharp text under the pill made the top busy, and the sign-in page was still plain black.
- Evidence: The [chat header check](../test/chat-workspace/chat-header.spec.ts) asserts the fade's blur, mask and that it covers the pill; the [sign-in check](../test/chat-workspace/owner-login.spec.ts) asserts the swoosh; both run on desktop and phone.

### UI-workbench-tabs-scroll Workbench tabs scroll on narrow phones

- Date: 2026-12-14
- Decision: The component workbench's tab list scrolls sideways when its four tabs don't fit, so the page itself never scrolls sideways.
- Why: The Foundations tab made the list 6 px wider than a 390 px iPhone, which failed the full suite's no-sideways-scroll checks in WebKit.
- Evidence: The [foundation](../test/system-workbench/foundation.spec.ts) and [AI pattern](../test/system-workbench/ai.spec.ts) checks on the iPhone project.

### UI-chat-notices Chat errors float below the header; approvals checks fail quietly

- Date: 2026-12-14
- Decision: A chat's error shows as a near-opaque glass notice centered just below the floating header pill. It sits above the top fade and is never under the pill, back or refresh buttons. It has a red icon, foreground text, its actions as small buttons and a dismiss button. A failing pending-approvals read no longer blocks opening a chat or restarts the connection. It shows a quiet status notice, "Can't check approval requests. Retrying.", and retries after 2, 5, 15 and 30 seconds, then every minute, until a read succeeds.
- Why: Elliott's Release 1 review: the error sat under the name pill and its close button overlapped refresh. A standalone-gateway pebble whose approvals check failed blocked the whole chat with a red banner. Automated review also found the top fade covering the error.
- Evidence: The [chat notice check](../test/chat-workspace/chat-notice.spec.ts) asserts no overlap with the pill or refresh, stacking above the fade, dismissal, and a usable chat with only the quiet notice while approvals fail, on desktop and phone. The [backoff unit tests](../apps/web/src/chat/approval-check.test.ts) cover delays, reset on success and conversation changes.

### UI-details-routines-cap Show five routines, then Show all

- Date: 2026-12-14
- Decision: The details panel lists a pebble's first five routines, followed by a "Show all N" toggle (and "Show fewer" once it's open). A routine opened from search always shows the full list. Each pebble starts collapsed.
- Why: Elliott's Release 1 review: a long routines list pushed About out of view.
- Evidence: The [details routines check](../test/chat-workspace/details-routines.spec.ts) covers 12 routines, the toggle and reaching About on desktop and phone.

### UI-section-fold Sidebar sections fold quickly, rows fade first

- Date: 2026-12-14
- Decision: Closing a sidebar section fades its rows out over `motion-hover` while their space closes on the `smooth` spring. Opening fades them in over `motion-overlay`. The sections below move with the same spring, so the list folds as one piece. This replaces the slow `gentle` height spring with rows that stayed opaque.
- Why: Elliott's Release 1 review: closing felt slow and looked like a line sweeping up over still rows instead of the section closing naturally.
- Evidence: The [section motion check](../test/chat-workspace/section-motion.spec.ts) samples every frame. The rows are faded while at least 30% of their space remains, the fold finishes within 450 ms, and the heading stays still. It runs on desktop and phone.

### UI-swoosh-dimmer Dim the dark sidebar swoosh again

- Date: 2026-12-14
- Decision: In dark mode the swoosh core is now #1c0e4a (was #22115a) and the glow #2c1d6b (was #3a2788). The sidebar strength drops from 0.7 to 0.5 and the backdrop strength from 0.38 to 0.3. Light mode is unchanged.
- Why: Elliott's Release 1 review: the purple on the black sidebar was still too bright.
- Evidence: Generated [tokens](../apps/web/src/ui/tokens.css) from [design/tokens.json](../design/tokens.json), checked by `check:ui`. The before and after sidebar screenshots were reviewed on desktop and phone.

### UI-phone-home The phone list follows the iOS home layout

- Date: 2026-12-14
- Decision: On a phone, the account avatar sits at the top left of the list, the brand is centered and New is a glass button at the top right. Search is a full-width glass pill floating above the home indicator; the account no longer has a footer. Rows are about 72 px tall with 44 px avatars, "Name · Role" at 17 px, a 15 px grey preview and the last activity time on the right ("9:12 AM", "Yesterday", weekday, date). Pins stay three across with larger avatars. There is no selected row or pin on a phone. Supersedes the phone part of UI-docked-sidebar-footer.
- Why: Elliott's Release 1 phone review: an empty bottom bar holding only his avatar, type far smaller than the mockups, and a selected state that can never be useful when only one pane shows. His iOS reference sidebar is the layout yardstick.
- Evidence: The [navigation page](../test/mobile/navigation-page.spec.ts) and [installed shell](../test/mobile/installed-shell.spec.ts) checks measure the header account, bottom dock and plain role text; [list times](../apps/web/src/ui/list-time.test.ts) are unit tested. Phone screenshots in light and dark were reviewed against draft 2 and the reference.

### UI-safe-areas Nothing interactive in the iOS system areas

- Date: 2026-12-14
- Decision: Controls and overlays (buttons, links, fields, call bar, chat notices) stay at least 8 px clear of the status bar or Dynamic Island and the home indicator, following Apple's layout guidance. Scrolling content may pass under them. The call bar gets 8 px of space below the safe top.
- Why: Elliott found the call bar up in the faded status area of the installed app, where it was hard to use.
- Evidence: The [safe area check](../test/mobile/pwa-viewport.spec.ts) applies iPhone insets (59/34), injects a call bar and fails if any visible control in the chat or list enters those bands. It was red with the call bar at 59–107 px before the fix.

### UI-section-fold-in-place Section rows fade in place while the list glides

- Date: 2026-12-14
- Decision: Closing a section fades its rows where they are, and the sections below glide up on the `snappy` spring in the same frame the tap lands. Opening fades the rows in from slightly above. No height animation and no clipping. The open state updates locally first; saving the layout runs as a transition. Supersedes UI-section-fold.
- Why: Elliott's phone review of release 70: opening and closing still felt slow and unresponsive. Measured under 6× CPU throttle, the old fold waited about 270 ms before anything moved.
- Evidence: The [section motion check](../test/chat-workspace/section-motion.spec.ts) samples frames: motion starts within 100 ms of the tap, no curtain clip, rows are faded before the next section passes them and everything settles within 450 ms. Without the in-place rule it was red (272 ms).

### UI-role-text Roles are plain text after the name

- Date: 2026-12-14
- Decision: RoleLabel is plain muted text after the name with a drawn dot separator, not a filled badge, at the name's size. Pins and rows share it.
- Why: The mockups and the iOS reference show "Name · Role" on one line; filled chips made the list read as busy.
- Evidence: The [installed shell](../test/mobile/installed-shell.spec.ts) check compares role and name sizes and requires a transparent background; [pinned layout](../test/chat-workspace/pinned-layout.ts) keeps the role on the name's line.

### UI-app-manifest Installed app colors match the black background

- Date: 2026-12-14
- Decision: The web app manifest's `theme_color` and `background_color` are the dark background token (#000000), not the pre-redesign #0c0c0e. The 512 px icon is listed once as `any` and once as `maskable` instead of one combined `any maskable` entry. The manifest gains `description`, `lang` and `dir`, and the page adds `mobile-web-app-capable` beside the Apple tag, which stays because iOS still needs it for startup images.
- Why: iOS PWA audit: the installed app's launch and title-bar tint no longer matched the black redesign, browsers warn about combined icon purposes, and Chrome deprecates the Apple-only capable tag.
- Evidence: The [manifest unit test](../apps/web/src/app-manifest.test.ts) compares the manifest colors with design/tokens.json and checks the icon purposes. The [PWA check](../test/mobile/pwa.spec.ts) still finds no Chromium installability errors.

### UI-ios-home-screen iPhone launch images, app badge, push and calls

- Date: 2026-12-14
- Decision: The installed iPhone app gets a launch image per iPhone size in light and dark (`apple-touch-startup-image` with `prefers-color-scheme`), each the loading screen's first frame, drawn from the real build by `scripts/build-launch-screens.mjs`. Alerts are declarative Web Push messages that carry the unread chat count for the Home Screen badge; the app corrects the badge while in view. The service worker keeps the hashed built code for cold opens; the page and owner data are never cached. The screen stays awake while a voice call starts or is live.
- Why: Elliott picked these from the iOS PWA audit: iOS showed a blank screen before the app's first frame, there was no unread count on the icon, alerts could be lost when iOS could not start the service worker, and the screen locked during calls.
- Evidence: [Launch image checks](../test/launch-screens.test.ts) (pixel sizes and media), [app badge](../apps/web/src/notifications/app-badge.test.ts), [service worker alerts](../apps/web/src/notifications/service-worker-alerts.test.ts), [screen wake](../apps/web/src/ui/screen-wake.test.ts), the plugin's [push tests](../test/plugin/test_web_push.py) and the [PWA browser check](../test/mobile/pwa.spec.ts) for the code cache. iOS picks the launch image from the phone's appearance, so a forced in-app appearance can differ for that first moment.

### UI-desktop-sidebar Desktop sidebar footer, glass header and avatar rail

- Date: 2026-12-14
- Decision: The desktop footer shows your photo (the account menu), your name over the connection status in words, and a glass Org chart button. Search and + in the header are round glass buttons beside a Collapse sidebar button. Rows are 56 px. Below 1024 px the sidebar folds into a 72 px avatar rail until the owner chooses; Collapse and Expand switch it and the choice is remembered on the device. The rail lists pins, then every section's chats in the full list's order (shared `sectionEntries`), with "Name · Role" tooltips and the selected chat on `surface-selected`. Tasks always use the full sidebar. Supersedes the desktop part of UI-docked-sidebar-footer.
- Why: Draft 2's approved desktop screens (footer, glass header, narrow rail); the old footer was a lone avatar and the connection label rule (UI-connection-label) had lost its visible text.
- Evidence: The [sidebar fold check](../test/chat-workspace/sidebar-fold.spec.ts) folds at 900 px, compares the rail's chats with the full list, opens a chat from the rail, and checks the remembered choice; it was red when the rail skipped a section. The same file checks the footer's name, status text and Org chart button.

### UI-search-palette Search is a ⌘K palette on desktop and a full sheet on a phone

- Date: 2026-12-14
- Decision: Search has kind chips (All, Pebbles, Messages, Crews, Files, Routines). An empty query lists your pebbles, then group chats. Device matches stay first; server results follow grouped by kind (Messages, Files, Routines), never repeating a pebble or crew already listed. On desktop the palette sits near the top, numbers the first nine pebbles ⌘1–9 and shows the keys in its footer. On a phone it is a full sheet: chips at the top, each result's kind on the right, and the field in a glass pill above the home indicator with a round close button. Shared `Chips` and the `palette` dialog size own the styling.
- Why: Draft 2's approved search screens; the old dialog was a small centered box on both sizes with no filters.
- Evidence: [Search sections](../apps/web/src/chat/search/sections.test.ts) unit tests (roster when empty, grouping without repeats, filters); the [search journey](../test/chat-workspace/search-pebbles-first.spec.ts) covers chips, ⌘2 and the phone sheet's geometry.

### UI-unread-pill Offscreen unread chats show a counted pill

- Date: 2026-12-14
- Decision: The sidebar's offscreen signal is a rounded `popover` pill with the signal dot, a count and a chevron ("3 unread ⌄", "1 needs you ⌄"), replacing the filled blue "Unread messages" button. It counts distinct chats beyond the visible list in that direction; tapping still scrolls to the nearest one without opening it.
- Why: Draft 2's phone home shows "N unread ⌄" floating above the search bar; a count says how much is waiting.
- Evidence: The [sidebar unread](../test/chat-workspace/sidebar-unread.spec.ts) and [attention](../test/chat-workspace/attention-status.spec.ts) journeys find the pills by their counted names and check they stay between the header and the footer on desktop and phone.

### UI-pebble-details-stack Pebble details is a page stack of grouped rows

- Date: 2026-12-14
- Decision: Pebble details drops its tabs. Under the avatar, "Name · Role", "@handle" and an Edit pill come grouped rows (shared `GroupedList` and `GroupedRow`): Library and Computer, then "Configure pebble" with Routines ("N on"), Tools & skills, Voice and Role & reporting ("Reports to …"), then About. Library, Routines and Computer push a page with Back to details and Close details that slides in with the smooth spring; the other rows open Edit pebble on the matching tab. The open page survives closing and reopening details for the same pebble, and a search result opens its page directly. The phone sheet and the desktop panel share it. Library tiles keep their loading bar inside the square. Supersedes the tab chips in the details panel; UI-details-routines-cap still applies on the Routines page.
- Why: Draft 2's approved Pebble details screen; About was pushed off screen by long tab content, and the rows show each setting's value before it's opened.
- Evidence: The [details checks](../test/chat-workspace/details-navigation.spec.ts), [routines](../test/chat-workspace/details-routines.spec.ts), [documents](../test/chat-workspace/documents.spec.ts), [agent media](../test/chat-workspace/agent-media.spec.ts) and [photo gallery](../test/chat-workspace/photo-gallery.spec.ts) journeys drive the rows through the shared [details driver](../test/chat-workspace/details-driver.ts) on desktop and phone. The photo gallery's square-tile check was red (tiles 2 px taller) until the tile's loading bar moved inside it.

### UI-swipe-pages Swipe between home and chat follows the finger

- Date: 2026-12-14
- Decision: In the installed phone app, a horizontal drag anywhere on the page (not only the 36 px edge) moves between home and the retained chat in both directions. Once the touch locks horizontal (10 px, and more sideways than down), both pages move with the finger through `--pc-swipe-open`. On release, `commitsSwipe` settles on the other page past `gesture.swipe-commit-fraction` or on a flick (about 0.9 page widths per second), and springs back otherwise; `releaseMs` settles over only the distance left, instantly under Reduce Motion. Text fields, open dialogs and menus, two fingers, vertical drags and content that can still scroll sideways keep the touch. The ordinary mobile browser keeps its own edge navigation. Supersedes the edge-only, threshold-only swipe.
- Why: Elliott on the live phone: swiping between screens "isn't smooth at all. Feels hard and sticky." The old swipe only started in a 36 px edge strip and nothing moved until the finger lifted.
- Evidence: [Release unit tests](../apps/web/src/ui/swipe-release.test.ts) (half-way, flick, flick back, jitter, settle time, velocity window) and the [phone gesture journeys](../test/mobile/composition-and-gesture.spec.ts), which check the page follows the finger mid-drag, a short slow drag springs back, a mid-screen drag navigates, and a sideways-scrolling code block keeps its swipe.

### UI-home-dim Home dims behind an open chat on a phone

- Date: 2026-12-14
- Decision: On a phone, home fades to 50% as it moves back 30% under an opening chat, and fades up as it returns, over `motion-panel`; during a swipe the fade follows the finger with `--pc-swipe-open`. Applies DESIGN.md, Sidebar on phone ("home moves back 30% and dims").
- Why: The push had no depth; the dim makes the chat read as the page on top, as in the approved Draft 2 motion.
- Evidence: The pinned-layout check now waits for the settled, full-opacity home before measuring, and was red while it measured mid-fade; the [phone gesture journeys](../test/mobile/composition-and-gesture.spec.ts) still pass.

### UI-settings-groups General settings are grouped lists

- Date: 2026-12-14
- Decision: General settings use the shared `GroupedList` and `GroupedRow`: Appearance (Appearance, Chat bubbles), Sidebar (App title), Notifications (Message alerts) and Features (Tasks, Proactive help), each labeled with an `h2` under the Settings title. Row titles stay on one line, descriptions wrap, controls keep their size, and a row holding a form gives the field the room. Account, Devices and Connections keep their current layouts for now.
- Why: Draft 2's approved settings screens use grouped lists, and Pebble details (UI-pebble-details-stack) already does.
- Evidence: The [appearance](../test/chat-workspace/interface-preferences.spec.ts), [app title](../test/chat-workspace/app-title.spec.ts), [message alerts](../test/chat-workspace/message-alerts.spec.ts) and [optional tasks](../test/chat-workspace/optional-tasks.spec.ts) journeys pass on desktop and phone, including axe; axe's heading-order check was red with `h3` group labels under the `h1` Settings title. Settled phone screenshots were checked: an earlier pass overflowed the row and clipped the title's descenders.

### UI-details-more-menu Pebble details has a ••• menu

- Date: 2026-12-14
- Decision: Pebble details' top bar has a ••• button (the shared `Menu`, named "More for {name}") opposite Close. It holds Make Main Pebble (enrolled, non-Main pebbles; opens Edit pebble on Role, where the confirmation lives), Copy handle ("@handle") and Open Org chart (closes details first).
- Why: Draft 2's approved Pebble details screen; these actions had no entry point from a chat.
- Evidence: The [details checks](../test/chat-workspace/details-navigation.spec.ts) open the menu, read the copied handle from the clipboard, reach Make Main Pebble in the editor and open the Org chart; the copy check was red when the handle lost its "@".

### UI-settings-groups-all Account, Devices and Connections are grouped lists

- Date: 2026-12-14
- Decision: Completes UI-settings-groups. Account has Photo, Password and Signed-in devices groups; forms and the photo picker sit in a padded `GroupedContent` row. Devices is one "Connected devices" group: a Pebble Crew app row with Add a device, then each device with Revoke access. The Connections list and the Add connection catalog render their service rows inside a `GroupedList`, square and full-width. Every group label is an `h2` under the Settings title. Grouped rows separate with a hairline whatever they hold.
- Why: Draft 2's approved settings screens; these three pages were the last ones on the old flat layout.
- Evidence: The [connections](../test/chat-workspace/connections.spec.ts), [device settings](../test/chat-workspace/device-settings.spec.ts) and [account photo](../test/chat-workspace/account-photo.spec.ts) journeys pass on desktop and phone, including their axe checks; settled desktop and phone screenshots were checked.

### UI-edit-pebble-banner Edit pebble has a swoosh banner and tab chips

- Date: 2026-12-14
- Decision: Edit pebble's title and @handle sit in a rounded `rail`-toned banner with a short `banner` swoosh (a new `swoosh-shape.banner` token, at the rail strength). Its tabs use a new `chips` variant of the shared tabs (`TabbedEditor tabStyle="chips"`): pills like the shared Chips, the active one in `primary`, keeping tab semantics. Settings keep underlined tabs.
- Why: Draft 2's approved Edit pebble screen.
- Evidence: The editor journeys (details navigation, role instructions, org chart, profile layout and recovery, disclosures, voice, page titles, design system) pass on desktop and phone with the tab roles unchanged; the settled desktop screenshot shows the active chip and the dim swoosh. The first pass lost the active fill to the dark-theme tab rule, so the chips variant now sets its dark state too.

### UI-sheet-drag Phone dialogs drag down to dismiss

- Date: 2026-12-14
- Decision: On touch screens, every dialog except the image viewer and the full-screen search sheet shows a grabber pill at its top (`dialog-grabber`, outside the close button's corner). Dragging it moves the panel with the finger (`useSheetDrag`); on release it closes past half its height or on a flick (the shared `commitsSwipe`), and springs back otherwise over `releaseMs`. Closing goes through Escape, so unsaved-change guards still ask first. Only the grabber starts a drag, so fields, lists and scrolling inside keep their touches.
- Why: DESIGN.md, Motion: "Sheets drag down to dismiss, with velocity"; Elliott wants iOS-like gestures.
- Evidence: The [sheet drag check](../test/mobile/sheet-drag.spec.ts) drives real touch input: a short slow drag springs back to the settled position, a long drag closes the dialog, and a drag on a field does nothing. It was red (the dialog stayed) with the close disabled.

### UI-gesture-focus-fixes Release speed, cancelled drags and details focus

- Date: 2026-12-14
- Decision: A swipe or sheet drag reads its release speed at the moment the finger lifts (`SwipeVelocity.read(now)`), so a finger that stopped before lifting counts as stopped and the page or sheet springs back unless it is past half. A cancelled sheet drag (`pointercancel`, when the system takes the touch) only springs back, never dismisses. Moving between pebble details pages by row or Back moves keyboard focus with the person: into the new page's Back button, and back onto the row they came from.
- Why: Review findings on UI-swipe-pages, UI-sheet-drag and UI-pebble-details-stack. A quick drag then a hold still committed; an interrupted drag could close a sheet; and the focused row or Back button unmounted, dropping focus to the page.
- Evidence: [swipe-release unit tests](../apps/web/src/ui/swipe-release.test.ts) cover a pause before lifting (red when the read ignored the release time). The [sheet drag check](../test/mobile/sheet-drag.spec.ts) cancels a long drag and expects the sheet to stay (red when cancel took the release path). The [details navigation check](../test/chat-workspace/details-navigation.spec.ts) opens Routines from the keyboard and expects focus on Back, then on the Routines row (red without the focus hand-off).

### UI-phone-headers-grok Phone headers, details page and a calmer fixed swoosh

- Date: 2026-12-14
- Decision: Header controls everywhere are round glass buttons (`Button` `glass` variant at the new `icon-float` size, 44 px on phones): the chat's Back, pebble details' Close/Back, Share and •••, the details pages' Back and Close, and the Settings and Org chart headers. On phone the chat header is Back (`HeaderBack`, widening to show the number of other unread chats), the name pill and the right-hand actions; the pill's "Name · Role" is one line that truncates at its end and drops the chevron. The Refresh button is gone from the header; Reload messages lives in the details ••• menu. Pebble details on phone are a full-screen page (`DetailsDock` → `PhoneDetailsPage`) that slides in and out sideways over the chat, paints under the status bar and home indicator, and never resizes the chat. Details gain Share (`ShareLinkButton`: the system share sheet with the pebble's chat link, or a copy with a check). The sidebar swoosh sits in a frame that stays on screen while the list scrolls (sticky when the page scrolls the list); its main stripe is narrower and softer, its thin stripe stronger, light mode paler, and its drift 40 s with visible travel.
- Why: Elliott's live iPhone review (2026-12-14): controls and titles looked blurred under the status bar (the chat header showed through the details page's status bar zone), the details sheet unfolded and squeezed the chat on close, the top controls didn't match his reference, a long title truncated the name, the Refresh icon was unclear, and the swoosh was too purple, scrolled with the list and its drift couldn't be seen. DESIGN.md sections Swoosh, Glass and elevation, Layouts and Safe areas are updated.
- Evidence: [chat header checks](../test/chat-workspace/chat-header.spec.ts) cover the one-line truncating pill (red when name and role truncated separately) and the phone Back count of other unread chats (red without the count). [Details navigation](../test/chat-workspace/details-navigation.spec.ts) checks on phone that details slide over without changing the chat's width and cover the whole screen with 44 px glass controls (red with the old width dock). The [sidebar unread check](../test/chat-workspace/sidebar-unread.spec.ts) scrolls the installed list and expects the swoosh to stay put (red without the sticky frame). [share-link unit tests](../apps/web/src/ui/share-link.test.ts) cover share, dismiss and copy. Workspace and browser checks reload through the ••• menu.

### UI-phone-header-centering The name pill stays centered beside wider side controls

- Date: 2026-12-14
- Decision: The phone chat header's side tracks share one minimum width (`--chat-header-edge`): 44 px, 84 px when Back shows an unread count, 96 px with header actions. The pill stays centered and truncates within the middle. The unused `.workspace.phone-details .conversation` rule and its class are removed.
- Why: Review finding on UI-phone-headers-grok: with a long title and an unread count, the empty right track shrank below Back and pushed the pill right, breaking the installed-shell centering rule.
- Evidence: The [chat header check](../test/chat-workspace/chat-header.spec.ts) "a long title stays centered while it truncates" measures the pill center at 390 and 320 px with two unread chats (red with the old `1fr max-content 1fr` tracks).

### UI-header-call Calls start from the chat header; the empty composer shows only the mic

- Date: 2026-12-14
- Decision: A pebble chat with voice shows Call as a round glass button (`icon-float`, Phone icon, "Voice chat") at the right end of the chat header, on phone and desktop, disabled while a reply runs or the chat can't act. The composer no longer carries a call button: with an empty field its action folds away (`ComposerAction` mode `idle`: zero width, scaled to 0.6, faded, hidden from assistive tech and the tab order) and only the mic shows; typing grows the same button back in as Send, and a running reply turns it into Stop as before. The phone header's right track already fits Call, and Call plus requests.
- Why: Elliott chose "Top bar only, like Grok" for where the call button lives (2026-12-14), after asking for the chat top bar to match his reference: Back, the name pill and Call. DESIGN.md Chat (Composer action) and the composer, voice bar and chat header entries are updated.
- Evidence: The [chat header check](../test/chat-workspace/chat-header.spec.ts) "Call is a round glass button at the right of the header" checks size, position, and that Call waits while a reply runs (red when Call ignored the running reply). The [composer entry check](../test/chat-workspace/composer-entry.spec.ts) checks the folded action, Send growing in on the same node, and that Call in the header opens voice setup. Interaction, reconnect and workspace checks now wait for Send to grow in and expect the folded action after a run.

### UI-launch-dark One dark launch screen that fades into light

- Date: 2026-12-14
- Decision: The installed iPhone app has one launch image per iPhone size, the dark loading screen's first frame, with no `prefers-color-scheme` media (it replaces the light and dark pairs of UI-ios-home-screen, under new file names). When the app's appearance resolves to light, the startup script (`holdLaunchFrame`) marks the root `data-launch` in an installed app, and the generated `:root[data-theme][data-launch]` token block keeps the dark values, so the first painted frame matches the launch image. Once the page has painted, `releaseLaunchFrame` removes the mark inside a view transition: the whole page crossfades into light over `motion-slow`. Reduce Motion, or a browser without view transitions, switches at once. Browser tabs never hold.
- Why: Elliott saw the launch screen disagree with the app's light or dark choice. iOS fixes an installed app's launch image when it is added to the Home Screen and never swaps it for the app's appearance (WebKit bug 259328), so it can't follow the setting. He chose one black launch screen that fades into light (2026-12-14).
- Evidence: The [startup check](../test/chat-workspace/startup.spec.ts) reads the first painted frame of a light app: dark and held when installed, light in a browser tab, and light after the handoff. It was red without the startup hold, and red without the generated launch token block. The [launch image tests](../test/launch-screens.test.ts) check one image per screen and no appearance media.

### UI-status-band One status band owns the status bar zone on every screen

- Date: 2026-12-14
- Decision: A static `.pc-status-band` at the top of `index.html` covers the status bar zone on every screen. It is fixed, full width, opaque, as tall as the top inset (`--status-band-height`) and painted in the color of the screen under it (`--status-surface`), and it sits under overlays (z-index 40). Full-screen surfaces reserve the zones with the `safe-screen` utilities from `ui/foundation.css`: the phone home and chat pages, pebble details, sheets and full-screen dialogs. foundation.css is the only file that reads the top inset; `check-ui-contract` fails on any other use, and on an `index.html` without the band. The per-page paddings in mobile.css, layout.css and sheet.tsx are gone.
- Why: Elliott (2026-12-14): the top of the sidebar and other pages looked blurred under the status bar, and the fix must be systemic, in one place. Our controls already started below the inset, but iOS 26 blurs about 105 pt down from the top of an installed app unless a fixed, opaque, full-width box covers its top edge. That box takes the blur's place and its color ([WebKit notes](https://github.com/rexdotsh/ios-pwa-top-blur)). It works with the existing `black-translucent` status bar, so the app needs no reinstall.
- Evidence: The [safe-area check](../test/chat-workspace/safe-area.spec.ts) walks every phone screen in light and dark with a 59 px status bar: home, chat, details and its Routines and Library pages, search, each Settings tab, the Org chart and Edit pebble. It checks that the band is there, fixed and full width, in the color of the screen under it (or that a sheet above it paints its own top), and that no button, link, field, tab or heading starts inside the zone. It was red without the band, and red when the chat page lost `safe-screen`. The UI contract check was red with the band removed from `index.html`.

### UI-phone-home-root Home is the phone's root page

- Date: 2026-12-14
- Decision: On a phone, opening the app lands on home (the chat list), and the chat the app restores stays loaded underneath it. A chat is pushed over home with its own history entry, so Back returns home. A chat link or a tapped alert opens its chat pushed over home. Tapping the chat that is already open and live only pushes it back in, with its draft, scroll and connection as they were; it does not reload. That shortcut is skipped while another chat's open is still pending, so the tap supersedes it. The chat under home is not marked read until it is shown. Each page keeps its own scroll, so the app sets `history.scrollRestoration` to `manual` (`ui/overlay-history.ts`). Desktop is unchanged. Tests that start in a chat open the app through `test/chat-workspace/app-driver.ts`, which taps the restored chat on a phone.
- Why: Elliott (2026-12-14): on mobile the home URL must open to the sidebar, not his agent, like the iOS reference.
- Evidence: The [phone home check](../test/chat-workspace/phone-home.spec.ts) opens the app on home, pushes a chat, goes Back home, reloads onto home, and opens a chat link over home. It was red with the app opening on the chat. The [history check](../test/chat-workspace/history-window.spec.ts) "startup transfers one recent page" was red (an extra `chat.snapshot`) when tapping the open chat reopened it. The [installed shell check](../test/mobile/installed-shell.spec.ts) "follows the document scroll-to-top" was red (home's list lost its scroll) with automatic scroll restoration. After review: the phone home check "is not marked read until it is shown" was red without the `phone && nav` read guard, and "tapping the open chat while another chat is opening" (desktop) was red without the pending-open guard.

### UI-phone-home-look Big pins, edged pebbles in light, values give way

- Date: 2026-12-14
- Decision: Phone home pins are 88 px faces (badge 18 px), three across. In light, every drawn pebble's silhouette gets a hairline stroke in `border` behind its fill, at one class of specificity so stacked crew faces and the flat loading pebble keep their own edges, so pale colors such as Snow stay visible; dark is unchanged. In a grouped row, the value shrinks far faster than the title (`flex-shrink: 1000`), so it truncates first, as on iOS.
- Why: The audit against Elliott's iOS reference and the draft-2 mockups (2026-12-14) found pins about half the reference size, white pebbles vanishing on the light home, and "Role & reporting" cut off while its value stayed whole. The avatar entry already called for a hairline on Snow in light.
- Evidence: The [phone home look check](../test/chat-workspace/phone-home-look.spec.ts) measures the pin width and reads the silhouette stroke in dark and light, and checks the "Role & reporting" title isn't clipped at 360 px. It was red with the old pins and no stroke, and red with the old value rule.

### UI-phone-home-read The chat under phone home stays unread until shown

- Date: 2026-12-14
- Decision: Revises UI-phone-home-root. While phone home covers the restored chat, the app sends no read acknowledgement for it; it acknowledges once the chat is pushed in. Tapping the open chat skips reopening only when no other chat's open is pending, so the tap supersedes a pending open.
- Why: Review of PR 102 found that opening the phone app cleared the restored chat's unread state while Elliott was still on home, and that a quick tap back to the open chat could be overwritten by a slower pending open.
- Evidence: The [phone home check](../test/chat-workspace/phone-home.spec.ts) "not marked read until it is shown" (phone) and "tapping the open chat while another chat is opening" (desktop) were each red without their guard.

### UI-phone-row-unread Phone home rows end with the unread dot

- Date: 2026-12-14
- Decision: Revises UI-avatar-status-colors for the phone home list only. An unread chat row shows the blue dot at the right end of its preview line, under the time, and its avatar drops the unread badge, keeping attention, active and the Main star. Pins, the chat header, details and desktop rows keep the avatar badge. Group rows follow the same rule. Lists pass `{ unreadBadge: false }` through the shared `Face` options (`ui/face.ts`); `OrganizationRail`'s `phoneList` turns on times and the trailing dot together.
- Why: Elliott's iOS reference sidebar puts the unread dot at the row's end. The coordinator chose to match it (2026-12-14), and Elliott can still change it on the decision card.
- Evidence: The [unread check](../test/chat-workspace/unread.spec.ts) on phones finds one unread dot per row, no avatar badge, the dot within 24 px of the row's end and centered on the preview line; desktop still finds the avatar badge. It was red with the trailing dot turned off.

### UI-chat-follow-one-switch One switch for following the latest message

- Date: 2026-12-15
- Decision: Revises UI-chat-follow-latest. The open chat's reading mode (following the latest message, or reading above it with Latest messages shown) changes in one place, `setFollowing` in `App.tsx`, so the follow state and the Latest messages button never disagree. A chat's saved place is read only when the chat is entered (opening it, switching back, closing settings); a history refresh while the chat is open never moves the view. At the bottom, a reply that arrives in pieces glides into view. Above it, nothing moves and Latest messages shows.
- Why: Elliott was at the bottom of a chat when Aurora's message arrived, and the view jumped up instead of showing it. Returning to the bottom with Latest messages or by sending did not update the saved place, so the refresh after the reply restored the old reading position.
- Evidence: The [message motion check](../test/chat-workspace/message-motion.spec.ts) "a reader back at the latest messages sees the next reply" returns to the bottom both ways, streams a reply word by word and commits it, and fails if the view ever moves up; it was red (3103 to 200 px) without the fix. It also checks that a reader above stays put with Latest messages shown, on desktop and iPhone size.

### UI-swoosh-balance The chat swoosh is a fainter echo of the sidebar's, on every screen

- Date: 2026-12-15
- Decision: Revises UI-phone-headers-grok and UI-brand-swoosh. The sidebar and chat swooshes are calibrated as a pair: the rail keeps its strength, and the chat backdrop rises to 0.5 (dark) and 0.4 (light) so it reads at roughly 70% of the sidebar's contrast. Phones draw the backdrop from its own `phone` geometry in `swoosh-shape` (portrait viewBox, centered crop, `opacity` to even it out) with no fade mask, because the wide desktop shape cropped to a phone showed only its transparent ends. DESIGN.md (Swoosh) says to fix a strong sidebar with the rail strength, never by dimming the shared colors.
- Why: Elliott: the swoosh behind the chat kept getting fainter when the problem was the sidebar, and now you can't see it at all. On a phone the chat swoosh measured 6 to 9 out of 255 against the page, which is invisible.
- Evidence: The [swoosh balance check](../test/chat-workspace/swoosh-balance.spec.ts) hides each host's content, screenshots it, and measures the swoosh's peak contrast. It requires the chat to be at least 45% of the sidebar and below it, in dark and light, on desktop and phone. It was red on main (phone dark: sidebar 41, chat 6; desktop light: sidebar 26, chat 11); it now reads sidebar 41 / chat 28-30 in dark and 26 / 17-20 in light.

### UI-composer-overlay Composer menus float over the chat; /models searches every model

- Date: 2026-12-20
- Decision: Revises UI-chat-model-picker and UI-model-picker-composition. Everything that opens from the composer renders in one layer, `ComposerOverlay` (`chat/ComposerOverlay.tsx`, `.pc-composer-overlay`): absolutely placed 8 px above the composer at its width, over the conversation, so the slash menu, the mention menu and the model picker never push messages up. The model picker is a panel in that layer, not a page dialog: it takes the layer's fixed height so typing never resizes it, closes on Escape, ✕ or a press outside, and keeps its desktop/phone focus rules. Its first-level search looks through every model of every provider (`chat/model-search.ts`: every word must appear in the model id, provider name or id; `-_:/.` count as spaces; no fuzzy letter matching), grouped by provider, 8 per provider with "N more in Provider" opening that provider with the search kept. Inside a provider the search covers that provider. Slash command results are transcript cards placed by the time they ran, not a footer pinned under the messages; a picker switch reads as one line ("Switched to …").
- Why: Elliott (2026-12-20): the /models search didn't find models, the picker opened up and off to the left instead of in the chat, the slash menu shifted the whole conversation up, and the "model changed" box stayed under every later message.
- Evidence: The [model picker check](../test/chat-workspace/model-picker-design.spec.ts) measures the panel against the composer (same left and width, 8 px gap), checks a message does not move when it opens, searches models across providers from the first level, follows "17 more in OpenAI", switches, and expects a single trace line in the log, in dark and light. The [command journey](../test/chat-workspace/commands.spec.ts) checks the slash menu leaves the last message in place. [Search unit tests](../apps/web/src/chat/model-search.test.ts) cover separators, provider words and no scattered-letter matches.

### UI-hold-pop A hold answers at once, pops, and owns the touch

- Date: 2026-12-22
- Decision: Revises UI-message-focus and UI-motion-foundation. The shared hold fires at 250 ms (was 350) everywhere. A held bubble shrinks to `gesture.press-scale` while the hold builds, then the lifted copy, the reaction strip and the menu arrive with the new `pop` spring, growing from `gesture.pop-scale` out of the corner beside the bubble. The bubble leaves its place while lifted. Phones dim to 78% without blur; desktop keeps the blur. Once a hold fires, `ui/touch-claim.ts` owns that touch until the finger lifts: no text selection, scroll, page swipe or click on release, for messages and sidebar rows alike. On touch nothing in a message row is selectable, and neither are the focus view and the shared context menu, because both open under a finger that is still down.
- Why: Elliott on the live phone: a long hold "highlights a lot of text while popping up the menu. Menu doesn't pop quick enough and not enough umph to it. Feels slow and laggy." Only the bubble refused selection, so once the focus view covered it, the held finger was over selectable text. Releasing could also click the backdrop and close the menu.
- Evidence: The [hold check](../test/mobile/message-hold.spec.ts) uses real touch input on a phone: the bubble gives before the menu opens, nothing in the message or the view is selectable, releasing leaves the menu open, and moving the held finger never swipes the page. The resting size has [unit tests](../apps/web/src/chat/message-focus.test.ts).

### UI-shared-control-polish Finger-sized controls, one dialog header, and closing returns you

- Date: 2026-12-22
- Decision: Fixes from an audit of every screen, each in its shared part. (1) On touch, `Input`, `InputGroup` and `Select` are 44 px tall, `Switch` is 51 × 31 px, `Checkbox` is 20 px, and `Toggle`, `Tabs`, chips, checkboxes and switches take a 44 px press through the new `touch-target` utility in `ui/foundation.css`. (2) `DialogContent` draws the round glass Close that page headers use, and `DialogHeader` puts a left-aligned title of the page-header size in line with it. (3) On a phone, dialogs opened from home (New pebble, Edit pebble, New task, New project board) float over home and no longer navigate to a chat; closing Settings or the Org chart returns to where it was opened. (4) `WorkspacePanels` clips the phone pages, so nothing can scroll them sideways. (5) `HeaderBack` widens around its unread count, and a group's faces shrink as one picture in the header pill and search rows. (6) A tooltip opens on hover or keyboard focus only. (7) Task board columns and the connection title lose their opaque fill, the board's phone Back is the shared round button, Routines use the shared grouped list, long names truncate in Connections, and a grouped row's title wraps beside a wide control.
- Why: Elliott wants repeat misses fixed once, in the shared part (2026-12-14). The audit found fields 36 px tall and switches 32 × 18 px on phones, two dialog header styles, home left shifted 60 px after a menu closed, the Back arrow drawn outside its button beside a count, and New pebble dropping the owner into a chat when closed.
- Evidence: The [shared controls check](../test/chat-workspace/shared-controls.spec.ts) presses 21 px around each kind of control on a phone, compares the three New dialogs' titles and Close buttons, scrolls the hidden chat into view and expects home not to move, and checks tooltips against a click and the keyboard. The [phone home check](../test/chat-workspace/phone-home.spec.ts) closes each dialog and page opened from home and from a chat. The [chat header check](../test/chat-workspace/chat-header.spec.ts) measures the widened Back and a group's pill.

### UI-swoosh-reset Both swooshes reset to the approved colors, sidebar clearly brighter

- Date: 2026-12-22
- Decision: Revises UI-swoosh-balance. The shared dark colors go back to the approved draft-2 values (core #22115a, glow #3a2788; light #cdbcf7, #a68bea), undoing the dimming that faded the chat too. The sidebar rises to 0.6 (dark) and 0.55 (light), and the chat sits at 0.45 and 0.4, so the chat reads at about half to 60% of the sidebar. The balance check now caps the chat at 80% of the sidebar.
- Why: Elliott: the sidebar never really got dimmed, both should be reset, and the sidebar should be brighter than the chat for sure.
- Evidence: The [swoosh balance check](../test/chat-workspace/swoosh-balance.spec.ts) reads sidebar 62 / chat 31-35 in dark and 45 / 23-26 in light, on desktop and phone. Before/after screenshots were shown to Elliott, who left the call to us (2026-12-22); shipped as shown.

### UI-disabled-reason Say why Create is off beside the button

- Date: 2027-01-02
- Decision: Applies DESIGN.md's Disabled and offline rule ("say why something is disabled when it isn't obvious") to New pebble. When the primary model can't be given to a new pebble, the reason is muted text (`Typography`) directly above the footer, in a status region that exists before the model loads, and it describes Create pebble. Nothing shows while the model loads. Only the latest model lookup counts: when it fails, the earlier reason and model name go and Create is off until a lookup succeeds, with everything typed kept. While a phone keyboard is open the reason is out of sight, so the focused field keeps its room; it still describes Create pebble, and shows again when the keyboard closes. The form keeps the focused field in view when the keyboard shrinks it. Model and personality keeps the provider and model only.
- Why: The reason sat inside a closed section, so the owner saw a disabled button and nothing else. At 390 px wide with 350 px visible, a four-line reason beside the footer left 28 px for the fields, less than one field.
- Evidence: The [new pebble check](../test/chat-workspace/new-pebble-model.spec.ts) holds back the model answer, then expects the reason in view above the disabled button, its text inside a status region that was there before the answer and set as the button's accessible description, with the section still closed. It also fails a later lookup after a refusal and after a usable model. The [phone check](../test/mobile/new-pebble-model.spec.ts) fakes a keyboard that leaves 350 px at 390 px wide and expects the focused field and Create in view. Both run on iPhone WebKit and Android Chromium, the first also on desktop, and failed before the change. Not verified: that a screen reader speaks the reason. None was run, and Tab skips a disabled button, so tabbing through the form does not reach its description. No real phone keyboard was used.
