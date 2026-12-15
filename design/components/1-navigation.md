# Navigation and shell

## Sidebar on phone {#sidebar-phone}

- **Source:** `apps/web/src/chat/Rail.tsx`, `apps/web/src/chat/rail/SearchDock.tsx`, `apps/web/src/ui/OrganizationRail.tsx`, `apps/web/src/ui/sidebar-unread.tsx`, `apps/web/src/ui/swipe-pages.ts`, `apps/web/src/ui/mobile.css`
- **Anatomy:** The home screen, top to bottom: your photo (account button) on the left, the centered wordmark, + on the right. Then the Chat/Tasks switch when Tasks is on, the pins row, the sections with their rows, and the floating full-width search bar at the bottom. The swoosh sits behind it all and stays put while the list scrolls over it.
- **States:** default (no row or pin looks selected), unread or attention offscreen (a "3 unread ⌄" pill floats above the search bar, or "⌃" below the header; tapping scrolls to the nearest one), scrolled (the header turns to glass), a reordering drag, empty (no pebbles yet: one row to create the first), and offline (the badge on your photo turns grey).
- **Light and dark:** a black or cool-white page with the `rail` tone behind the list. The swoosh is dim in dark and a pale lavender in light.
- **Phone and desktop:** phone only. Desktop uses the persistent sidebar.
- **Motion:** opening a chat pushes it in from the right while home moves back 30% and dims. A horizontal swipe anywhere moves between home and the open chat: both pages follow the finger and settle over only the distance left. Rows rise in with `motion-stagger` on first load.
- **Do:** keep search at the bottom, full width.
- **Don't:** add a bottom tab bar, a connectors grid, or a second search entry.

## Sidebar on desktop {#sidebar-desktop}

- **Source:** `apps/web/src/chat/Rail.tsx`, `apps/web/src/chat/rail/AccountFooter.tsx`, `apps/web/src/ui/WorkspacePanels.tsx`, `apps/web/src/ui/sidebar-fold.ts`, `apps/web/src/ui/layout.css`
- **Anatomy:** A persistent resizable column with the collapse button, the wordmark, and round glass search and + buttons at the top; compact pins, quiet section labels, two-line rows (no times, 56 px), and a footer with your photo, your name over "Hermes connected", and a glass Org chart button.
- **States:** default, resized (280–960 px), folded into the narrow rail (automatic below 1024 px until you choose; your choice is remembered on the device), and reordering. Tasks always use the full sidebar.
- **Light and dark:** the `rail` surface with the rail swoosh. Selection uses `surface-selected`, never purple.
- **Phone and desktop:** desktop only (768 px and wider).
- **Motion:** resizing is direct. Folding swaps to the rail, which fades in over `motion-overlay`. Reflow after a reorder uses `gentle`.
- **Do:** keep it visible while chatting. Its own layout, not a stretched phone.
- **Don't:** show per-row times here, or role chips with fills.

## Narrow avatar rail {#sidebar-narrow}

- **Source:** `apps/web/src/chat/rail/AvatarRail.tsx`, `apps/web/src/ui/rail-entries.ts`, `apps/web/src/ui/sidebar-fold.ts`
- **Anatomy:** a 72 px column: pins, then each section's chats (same order as the full list) between thin dividers, each avatar with its badge. At the bottom: expand, search, + and your account.
- **States:** default, hover (a tooltip with "Name · Role"), selected (`surface-selected` behind the avatar), unread and attention badges.
- **Light and dark:** as the desktop sidebar.
- **Phone and desktop:** desktop windows too narrow for the full sidebar.
- **Motion:** the column fades in over `motion-overlay` when the sidebar folds; nothing moves under Reduce Motion.
- **Do:** keep every pebble reachable.
- **Don't:** hide unread or attention states.

## Sidebar header and + menu {#sidebar-header}

- **Source:** `apps/web/src/chat/rail/RailHeader.tsx`, `apps/web/src/SidebarTitleSetting.tsx`
- **Anatomy:** the wordmark (the Sidebar title setting, in Caprasimo), a round glass + button that opens a menu (New pebble, New group chat, New section), and the account button.
- **States:** default, pressed, menu open, and a custom title.
- **Light and dark:** glass circle buttons. The wordmark is `foreground`.
- **Phone and desktop:** centered on phone, left-aligned on desktop.
- **Motion:** the menu springs from the button with `smooth`, and items fade in with `motion-overlay`.
- **Do:** keep the menu to creation actions.
- **Don't:** put settings or navigation in the + menu.

## Account button and connection badge {#account-button}

- **Source:** `apps/web/src/chat/rail/AccountMenu.tsx`, `apps/web/src/OwnerPhoto.tsx`, `apps/web/src/ui/StatusDot.tsx`, `apps/web/src/OwnerAccount.tsx`
- **Anatomy:** your photo in a glass circle with a small status dot, which is the Hermes connection. The menu holds Org chart, Settings and Sign out, and Settings shows the connection label.
- **States:** connected (`success`), reconnecting (muted, pulsing), offline (grey), and menu open.
- **Light and dark:** the dot keeps a 2 px ring in the page color so it reads on any photo.
- **Phone and desktop:** top left of home on phone. The sidebar footer on desktop, with your name and the status in words.
- **Motion:** the dot changes color over `motion-overlay`. Reconnecting pulses slowly, and stops under Reduce Motion.
- **Do:** say the connection state in words somewhere it can be read.
- **Don't:** use red for a normal reconnect.

## Pins {#pins}

- **Source:** `apps/web/src/chat/rail/PinnedPebbles.tsx`, `apps/web/src/ui/PebbleTile.tsx`, `apps/web/src/ui/OrganizationRail.tsx`
- **Anatomy:** an avatar with "Name · Role" under it on one line (the role truncates first), the Main star badge, and a presence badge (unread, attention, active).
- **States:** default, selected (a `surface-selected` tile, desktop only), pressed, dragging (lifted 1.03), unread, attention (gold), active (a breathing avatar), and the Main pebble.
- **Light and dark:** a transparent tile, with `surface-selected` when chosen.
- **Phone and desktop:** big (about 88 px avatars, three across, like the reference) on the phone home screen. Compact on desktop.
- **Motion:** press scales to `gesture.press-scale`. Reorder lifts and neighbors spring aside with `gentle`.
- **Do:** limit pins to the people you talk to most.
- **Don't:** add text badges or counts on pins. The dot is enough.

## Sections {#sections}

- **Source:** `apps/web/src/ui/OrganizationRail.tsx`, `apps/web/src/ui/organization.ts`
- **Anatomy:** a quiet uppercase-free label in `muted-foreground` with a chevron, then its rows. A context menu (hold or right-click) has Rename, Collapse and Remove section.
- **States:** expanded, collapsed (with an unread summary dot), dragging (header lifted), insertion gap (a 40 px space), renaming (an inline field), and empty.
- **Light and dark:** text only, with no fill or border.
- **Phone and desktop:** the same on both. Touch reorders by holding, then moving the same finger.
- **Motion:** closing fades the rows in place over `motion-hover` while the sections below glide up on the `snappy` spring, starting on the tap frame; opening fades the rows in from 12 px above over `motion-overlay`. No height animation or clipping. The chevron rotates. The insertion gap opens with `gentle`.
- **Do:** keep sections as organization only. They never change chat membership.
- **Don't:** add grip handles or Move up/down items.

## Chat rows {#rows}

- **Source:** `apps/web/src/ui/NavigationItem.tsx`, `apps/web/src/ui/RoleLabel.tsx`, `apps/web/src/ui/list-time.ts`, `apps/web/src/ui/CrewFaces.tsx`, `apps/web/src/chat/preview-text.ts`
- **Anatomy:** an avatar (or stacked faces with +N for a group), "Name · Role" on the first line, and a preview in `muted-foreground` on the second. On phone the time sits at the right of the first line, and an unread chat's blue dot sits at the right end of the preview line, like the iOS reference; the row's avatar then shows only attention or active work.
- **States:** default, hover (`surface-hover`, pointer only), pressed, selected (`surface-selected`, desktop only), unread (a blue dot, bolder name), attention (gold), active (a working caption replaces the preview), shortcut (an arrow glyph), and dragging.
- **Light and dark:** no borders. States are fills only.
- **Phone and desktop:** phone rows show times ("9:12 AM", "Yesterday", a weekday this week, then "Dec 4") and are 72 px tall with 44 px avatars. Desktop rows have no times. Nothing is selected on the phone list, because the list and the chat are never on screen together.
- **Motion:** press highlights after `gesture.press-delay-ms`. Rows reflow with `gentle`.
- **Do:** keep previews to one line, with Markdown stripped.
- **Don't:** use filled role chips or colored row backgrounds.

## Drag states {#drag}

- **Source:** `apps/web/src/ui/rail-drag.ts`, `apps/web/src/ui/rail-drop.ts`, `apps/web/src/ui/hold-drag.ts`
- **Anatomy:** a lifted copy that follows the pointer, a dimmed source, an insertion gap or row edge marking the target, and the list auto-scrolling near its edges.
- **States:** idle, armed (touch held), lifted, over a target, dropped (saves once), and cancelled (saves nothing).
- **Light and dark:** the lifted copy uses `popover` with `shadow-glass`.
- **Phone and desktop:** native drag for mouse and trackpad. A hold then drag on touch.
- **Motion:** lift scales to `gesture.lift-scale`, and neighbors move with `gentle`. Drop settles with `smooth`.
- **Do:** let movement before the hold scroll the list.
- **Don't:** show drag handles.

## Chat and Tasks switch {#mode-switch}

- **Source:** `apps/web/src/chat/rail/RailHeader.tsx`, `apps/web/src/components/ui/toggle-group.tsx`
- **Anatomy:** a two-segment glass control with Chat and Tasks.
- **States:** Chat selected, Tasks selected, and hidden (Tasks is off in Settings).
- **Light and dark:** the selected segment is `primary` on glass.
- **Phone and desktop:** under the header on both.
- **Motion:** the selected pill glides between segments with `snappy`.
- **Do:** show it only when Tasks is on.
- **Don't:** add more modes here.

## Startup and connection banners {#startup}

- **Source:** `apps/web/src/StartupScreen.tsx`, `apps/web/src/ui/EntryShell.tsx`, `apps/web/src/ui/launch-frame.ts`, `apps/web/src/OwnerShell.tsx`, `apps/web/public/offline.html`, `apps/web/src/chat/ConversationAttention.tsx`
- **Anatomy:** the loading screen (the flat brand pebble centered over the swoosh), the sign-in page, the offline page, and an inline reconnecting line. The loading and sign-in pages share one entry shell with the swoosh behind them. The brand pebble is the `foreground` ink with eyes in the `background` color: white on black in dark, black on white in light. No shading, no color, no badge.
- **States:** starting, signing in, ready (fades into the app), reconnecting, and offline.
- **Light and dark:** the page background. Text in `foreground` and `muted-foreground`. The installed iPhone app always launches dark: its one launch image is the dark first frame, so a light app starts on that frame and crossfades into light once the page has painted.
- **Phone and desktop:** the same.
- **Motion:** the pebble hops eagerly (one quick hop every 0.8 s, stretching in the air and squashing on landing) while it looks both ways and blinks. The swoosh shows at the sidebar's strength and drifts. Reduce Motion holds the pebble still and switches from the dark launch frame to light at once. The launch crossfade runs over `motion-slow` on `ease-out`. The shell fades in after startup.
- **Do:** keep the last good screen visible while reconnecting.
- **Don't:** flash a red banner for a short reconnect.
