# Surfaces

## Chat header pill {#chat-header}

- **Source:** `apps/web/src/ui/ConversationIdentity.tsx`, `apps/web/src/ui/HeaderBack.tsx`, `apps/web/src/App.tsx`
- **Anatomy:** a floating glass pill with the avatar and "Name · Role" (or a group's faces and name) on one line that truncates at its end, so the name always shows first. The whole pill is the details button. On phone a round glass Back sits on the left (it widens into a pill with the number of other unread chats) and the small chevron is dropped; on desktop the pill keeps its chevron. Header actions sit on the right as round glass buttons: Call for a pebble with voice (outermost, disabled while a reply runs), with requests to review beside it.
- **States:** default, pressed (opens details), working (the avatar breathes), and attention (a gold badge).
- **Light and dark:** glass over the scrolling transcript.
- **Phone and desktop:** centered on both.
- **Motion:** press uses `snappy`. Opening details uses `smooth`.
- **Do:** let content scroll under it; a fading blur (`background` at 82%, 12 px blur, 112 px tall) softens messages as they pass beneath the pill and buttons. Its accessible name is its visible text plus "Show details" or "Hide details".
- **Don't:** add a header bar or a Refresh button; reloading a chat is in the details ••• menu.

## Sheets {#sheets}

- **Source:** `apps/web/src/components/ui/sheet.tsx`, `apps/web/src/components/ui/drawer.tsx`, `apps/web/src/chat/Drawer.tsx`
- **Anatomy:** a `popover`-colored panel that rises from the bottom, with a grab handle, a title row (back or close on the left, the title centered, an action on the right) and pushed sub-pages.
- **States:** closed, open, pushed page, dragging, and dismissing.
- **Light and dark:** dark sheets use `background` with `card` groups. Light sheets use `rail` with white groups.
- **Phone and desktop:** phone only. Desktop uses the right panel or a dialog for the same content.
- **Motion:** springs up with `smooth`. Drag down to dismiss uses velocity, and the backdrop fades over `motion-overlay`. Browser Back closes the top sheet.
- **Do:** push sub-pages inside the sheet.
- **Don't:** stack more than one sheet.

## Right details panel {#details-panel}

- **Source:** `apps/web/src/ui/DetailsDock.tsx`, `apps/web/src/chat/Inspector.tsx`, `apps/web/src/chat/RoutineList.tsx`
- **Anatomy:** a column beside the chat holding the Pebble details page stack: the profile and grouped rows, and the Library, Routines and Computer pages they push, each with Back and Close.
- **States:** closed, open, wide (an overlay on narrower windows), and a document open (the reader takes the panel).
- **Light and dark:** `details` surface with a hairline divider.
- **Phone and desktop:** desktop and tablet. A phone shows the same content as a full-screen page that slides over the chat.
- **Motion:** the width springs with `smooth`, and the chat reflows without jumping.
- **Do:** keep the chat usable while it's open. Keep the open page when the panel closes and reopens for the same pebble. Show at most five routines, then a "Show all N" toggle.
- **Don't:** open a second panel on the left.

## Dialogs and confirmations {#dialogs}

- **Source:** `apps/web/src/components/ui/dialog.tsx`, `apps/web/src/components/ui/alert-dialog.tsx`, `apps/web/src/ui/DiscardChanges.tsx`, `apps/web/src/ui/sheet-drag.ts`
- **Anatomy:** a centered `popover` panel with a title on the left and the round glass Close in line with it on the right (`DialogHeader`, the same size as a page header), a short body and actions on the right (the safe action plus one primary or destructive). DiscardChanges is the only discard prompt.
- **States:** open, busy, error, and closed (focus returns to the trigger).
- **Light and dark:** `popover` on a dimmed backdrop.
- **Phone and desktop:** compact dialogs on phone, never full screen for a confirmation. On touch, a grabber pill at the top drags the panel down: it follows the finger and closes past half its height or on a flick (through Escape, so unsaved-change guards still ask), else springs back. A finger that stops before lifting counts as stopped, and an interrupted drag only springs back. The image viewer and the full-screen search sheet have their own close.
- **Motion:** scale from 0.96 and fade with `smooth`.
- **Do:** name the exact thing being deleted.
- **Don't:** ask to confirm reversible actions.

## Menus and popovers {#menus}

- **Source:** `apps/web/src/components/ui/dropdown-menu.tsx`, `apps/web/src/components/ui/context-menu.tsx`, `apps/web/src/components/ui/popover.tsx`, `apps/web/src/ui/primitives.tsx`
- **Anatomy:** a glass or `popover` list of actions with icons, separators between groups, and destructive actions last in `destructive`.
- **States:** open, highlighted item, disabled item, submenu, and empty (one "No actions" item).
- **Light and dark:** `popover` with `shadow-glass`.
- **Phone and desktop:** opens where you pressed, kept 12 px from the screen edges. Context menus come from hold, right-click or the keyboard menu key.
- **Motion:** springs from the press point with `smooth`, and fades over `motion-overlay`.
- **Do:** return focus where it was after keyboard use.
- **Don't:** add overflow ••• buttons to sidebar rows on desktop.

## Command palette {#palette}

- **Source:** `apps/web/src/chat/SearchOverlay.tsx`, `apps/web/src/components/ui/command.tsx`
- **Anatomy:** a centered glass panel with the field on top, kind chips, and results (pebbles first, then content). Keyboard hints sit in the footer.
- **States:** as search results.
- **Light and dark:** glass.
- **Phone and desktop:** desktop (⌘K). Phone uses the search sheet.
- **Motion:** springs in with `smooth` from 0.98.
- **Do:** support arrows, Enter and Escape.
- **Don't:** trap focus after closing.

## Image viewer {#image-viewer}

- **Source:** `apps/web/src/components/ui/image-viewer.tsx`
- **Anatomy:** a full-screen black backdrop with the image, zoom and pan, and close, download and share actions in glass circles.
- **States:** loading, shown, zoomed, unavailable (retry), and a video playing.
- **Light and dark:** always black behind media.
- **Phone and desktop:** pinch and double-tap on phone. Wheel and buttons on desktop.
- **Motion:** opens from the thumbnail with a shared-element zoom (`smooth`). Zoom changes take `motion-overlay`. Swipe down closes it.
- **Do:** keep the download icon legible on any image.
- **Don't:** leave the viewer open over a different chat.

## Document reader {#document-reader}

- **Source:** `apps/web/src/documents/DocumentReader.tsx`, `apps/web/src/documents/DiagramPreview.tsx`
- **Anatomy:** a reading column with the title, the rendered Markdown or diagram, and close and download.
- **States:** loading, shown, unsupported (download only), and failed.
- **Light and dark:** `background` with `foreground` text.
- **Phone and desktop:** a full sheet on phone, the right panel or expanded view on desktop.
- **Motion:** pushes in with `smooth`.
- **Do:** keep links working inside the reader.
- **Don't:** run scripts from documents.

## Computer view {#computer-view}

- **Source:** `apps/web/src/chat/ComputerPanel.tsx`
- **Anatomy:** a status row (Asleep, Starting, Running), the live screen when running, and Stop Computer.
- **States:** asleep, starting, running, stopping, unavailable, and failed.
- **Light and dark:** the screen sits on black. The status uses grouped-list styling.
- **Phone and desktop:** a details row that pushes its own page, in the phone sheet and the desktop panel.
- **Motion:** the screen fades in when the stream is ready.
- **Do:** show the real status.
- **Don't:** show a screen before the session is live.

## Toasts and alerts {#toasts}

- **Source:** `apps/web/src/components/ui/sonner.tsx`, `apps/web/src/components/ui/alert.tsx`, `apps/web/src/chat/ChatNotice.tsx`
- **Anatomy:** a glass toast with an icon, one short line and an optional action. Inline alerts are a `card` row with an icon and text.
- **States:** info, success, error, with action, and dismissed.
- **Light and dark:** glass. Icons take the status color, and text stays `foreground`.
- **Phone and desktop:** top center on phone, below the safe area. Bottom right on desktop.
- **Motion:** slides 8 px and fades with `smooth`. Auto-dismiss after a few seconds, except errors.
- **Do:** say what happened in one line.
- **Chat notices:** a chat's errors float as a glass notice just below the header pill, above the top fade, never under the pill or its buttons. An error has a red icon, its actions and a dismiss button. A quiet notice (grey icon, small muted text, no dismiss) reports something the app is already retrying, such as an approvals check, and never blocks the chat.
- **Don't:** toast things the screen already shows.
