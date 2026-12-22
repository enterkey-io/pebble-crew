# Lists

## Grouped list {#grouped-list}

- **Source:** `apps/web/src/ui/GroupedList.tsx`, `apps/web/src/components/ui/item.tsx`, `apps/web/src/ui/NavigationItem.tsx`
- **Anatomy:** the base for every settings-style list. A `card`-colored rounded group (about 14 px) holds rows separated by hairlines. Each row has an optional icon, a title, an optional description, and on the right either a value in `muted-foreground`, a switch, or a chevron. A small group label sits above the group, and an optional footnote sits below it.
- **States:** row default, pressed (`surface-hover`), disabled, loading value (a short skeleton), and destructive row (`destructive` text).
- **Light and dark:** dark groups are `card` on black, and light groups are white on `background`.
- **Phone and desktop:** full-width groups in sheets on phone. The same groups in the right panel and dialogs on desktop.
- **Motion:** rows highlight after `gesture.press-delay-ms`. A pushed sub-page slides in with `smooth`.
- **Do:** show the current value on the row before it's opened.
- **Don't:** use tables or bordered cards for settings.

## Search results {#search-results}

- **Source:** `apps/web/src/chat/SearchOverlay.tsx`, `apps/web/src/chat/search-roster.ts`, `apps/web/src/chat/search/sections.ts`, `apps/web/src/chat/search/SearchResultDialog.tsx`, `apps/web/src/components/ui/dialog.tsx`
- **Anatomy:** kind chips (All, Pebbles, Messages, Crews, Files, Routines), then results grouped by kind. Matching pebbles and crews always come first: they are filtered on the device as you type, with no wait, and the top one is selected so Enter opens its chat. Content results (messages, files, routines) come from the owner's server after a short pause and appear below. When no pebble matches, content results fill the list. Each result is a row with an avatar or icon, a title, and a snippet with the match highlighted in `foreground` bold. A coverage note says what was searched.
- **States:** empty query (your pebbles, then group chats), searching, results, no results, partial coverage, and a preview of a selected result.
- **Light and dark:** `popover` palette or sheet. The highlighted row is `accent`.
- **Phone and desktop:** a full sheet on phone: chips at the top, the kind of each result on the right, and the field in a glass pill at the bottom beside a round close button. A ⌘K palette on desktop (`palette` dialog size), with arrow-key navigation, ⌘1–9 on the first nine pebbles listed, and a footer with the keys.
- **Motion:** opens with `smooth`. Results fade in over `motion-overlay`, without reflowing the field.
- **Do:** match pebbles by name and role from the first letter, so a long roster is one or two keystrokes from any chat. Keep content search on the owner's server, and say so.
- **Don't:** show results from services the owner hasn't connected.

## Library: media grid {#media-grid}

- **Source:** `apps/web/src/chat/FilesPanel.tsx`, `apps/web/src/components/ui/media-gallery.tsx`, `apps/web/src/chat/generated-media.tsx`
- **Anatomy:** All, Media and Files chips, then a three-column grid (phone) or auto-fill grid (desktop) of square thumbnails with a 2 px gap. Videos show a play glyph and their length.
- **States:** loading (thumbnail skeletons), loaded, image unavailable (a retry tile), empty ("No media yet"), and more on scroll.
- **Light and dark:** thumbnails sit on `muted`, with no borders.
- **Phone and desktop:** inside Pebble details. A sheet sub-page on phone, the right panel on desktop.
- **Motion:** a thumbnail opens the image viewer with a shared-element zoom (`smooth`). Tiles fade in as they load.
- **Do:** load in pages and continue on demand.
- **Don't:** fetch remote images. Only owner-authorized files show.

## Library: files list {#files-list}

- **Source:** `apps/web/src/chat/FilesPanel.tsx`, `apps/web/src/components/ui/attachment.tsx`
- **Anatomy:** a grouped list. Each row has a file-type icon, the name (middle-truncated), size and date in `muted-foreground`, and a download action.
- **States:** default, downloading, failed (retry), unavailable, and empty ("No files yet").
- **Light and dark:** as grouped list.
- **Phone and desktop:** as media grid.
- **Motion:** as grouped list. Opening a document pushes the reader.
- **Do:** open documents in the reader, not a new tab.
- **Don't:** show local server paths.

## Routines {#routines}

- **Source:** `apps/web/src/chat/RoutineList.tsx`, `apps/web/src/chat/Inspector.tsx`, `apps/web/src/proactive/ProactiveSetup.tsx`
- **Anatomy:** a grouped list. Each row has the routine name, its schedule in words ("Weekdays at 9 AM") in `muted-foreground`, and a switch.
- **States:** on, off, saving (the switch moves at once and rolls back on failure), failed, and empty ("No routines").
- **Light and dark:** as grouped list.
- **Phone and desktop:** a sheet sub-page on phone, the Routines tab of the right panel on desktop.
- **Motion:** switches use `snappy`.
- **Do:** describe schedules in plain words.
- **Don't:** show cron syntax.

## Tools & skills {#tools-list}

- **Source:** `apps/web/src/PebbleEditor.tsx`, `apps/web/src/profiles/tool-session.ts`
- **Anatomy:** a search field, then grouped rows. Each has the tool or skill name, one line on what it does, and a switch. The summary row on the details page shows the count ("12 on").
- **States:** on, off, unavailable (with the reason), changed but unsaved, saving, and conflict (changed elsewhere).
- **Light and dark:** as grouped list.
- **Phone and desktop:** a sheet sub-page on phone, an Edit pebble tab on desktop.
- **Motion:** as grouped list.
- **Do:** keep unsaved edits through a reconnect.
- **Don't:** enable a tool the native runtime can't load.

## Settings groups {#settings-list}

- **Source:** `apps/web/src/WorkspaceSettings.tsx`, `apps/web/src/GeneralSettings.tsx`, `apps/web/src/SidebarTitleSetting.tsx`, `apps/web/src/notifications/MessageAlertsSetting.tsx`, `apps/web/src/OwnerAccount.tsx`, `apps/web/src/DeviceSettings.tsx`, `apps/web/src/ui/GroupedList.tsx`
- **Anatomy:** grouped lists. General has four groups: Appearance (Appearance, Chat bubbles), Sidebar (App title), Notifications (Message alerts) and Features (Tasks, Proactive help), each a shared `GroupedList` with an `h2` label. A row's title stays on one line, its description wraps, and its control keeps its size; a value truncates before the title does, as on iOS; a row holding a form gives the field the room. Account has Photo, Password and Signed-in devices groups (forms sit in a padded `GroupedContent`). Devices lists paired devices. Connections lists services.
- **States:** as grouped list, plus changes sync to other devices.
- **Light and dark:** as grouped list.
- **Phone and desktop:** a settings sheet with pushed pages on phone. A dialog with a sidebar of sections on desktop.
- **Motion:** pages push with `smooth`. The sheet drags down to dismiss.
- **Do:** apply changes immediately and share them across devices.
- **Don't:** add Usage, Subscription, Language or Haptics pages.

## Connections {#connections-list}

- **Source:** `apps/web/src/connections/ConnectionsPanel.tsx`, `apps/web/src/connections/ServiceRow.tsx`, `apps/web/src/connections/ConnectionDetail.tsx`
- **Anatomy:** a search field, then service rows (a logo, the name, a status line: Connected, Needs sign-in, Key saved) that push a detail page with tools and sign-in or key entry. The list and the Add connection catalog are grouped lists (square rows inside one rounded group).
- **States:** connected, needs sign-in, signing in, key saved, key failed (with receipt), unavailable, and unsaved tool edits.
- **Light and dark:** as grouped list. Status words in `success` or `attention`.
- **Phone and desktop:** pushed pages on phone, a two-pane view on desktop.
- **Motion:** as grouped list.
- **Do:** keep OAuth and API-key services visually distinct.
- **Don't:** show a success state before the server confirms.

## Devices {#devices-list}

- **Source:** `apps/web/src/DeviceSettings.tsx`, `apps/web/src/DevicePairing.tsx`
- **Anatomy:** one "Connected devices" group: a Pebble Crew app row with Add a device (which shows a code or QR), then a row per device (the name, last connected, Revoke access).
- **States:** this device, other device, pairing, paired, and removing (confirm).
- **Light and dark:** as grouped list.
- **Phone and desktop:** the same.
- **Motion:** as grouped list.
- **Do:** mark this device.
- **Don't:** remove a device without confirming.

## Suggestions (commands and mentions) {#suggestions}

- **Source:** `apps/web/src/chat/CommandSuggestions.tsx`, `apps/web/src/chat/MentionSuggestions.tsx`
- **Anatomy:** a compact `popover` list above the composer. Commands show /name and one line. Mentions show an avatar and "Name · Role".
- **States:** open, highlighted item, filtering, no matches (closes), and selected (inserted into the field).
- **Light and dark:** `popover`, with the highlighted item in `accent`.
- **Phone and desktop:** it sits above the keyboard on phone and the composer on desktop.
- **Motion:** rises 4 px and fades over `motion-overlay`.
- **Do:** use the open conversation's commands.
- **Don't:** send a command as a model message.
