# Screens

## Settings {#settings-screen}

- **Source:** `apps/web/src/WorkspaceSettings.tsx`, `apps/web/src/GeneralSettings.tsx`
- **Anatomy:** General (Appearance, Chat bubbles, Sidebar title, Tasks, Message alerts), Account, Devices and Connections, each a page of grouped lists.
- **States:** as grouped list.
- **Light and dark:** as grouped list.
- **Phone and desktop:** a sheet with pushed pages on phone. A dialog with a section list on the left on desktop.
- **Motion:** pages push with `smooth`.
- **Do:** keep every setting one tap from its group.
- **Don't:** add settings for features Pebble Crew doesn't have.

## Pebble details {#pebble-details}

- **Source:** `apps/web/src/chat/Inspector.tsx`, `apps/web/src/ui/DetailsDock.tsx`, `apps/web/src/ui/ShareLinkButton.tsx`
- **Anatomy:** round glass header buttons (Close on the left, a back chevron on phone; Share and ••• on the right), then a big avatar, "Name · Role" and an Edit pill, then grouped rows: Library, Routines, Computer, Tools & skills, Voice, Role & reporting, each showing its count or value. Library, Routines and Computer push a page with Back and Close (keyboard focus moves to Back, and returns to the row on the way back); Tools & skills, Voice and Role & reporting open Edit pebble on that tab. About follows the groups. Share opens the system share sheet with a link to the pebble's chat, or copies it and shows a check. ••• opens Make Main Pebble (when it isn't Main; opens Edit pebble on Role), Copy handle, Open Org chart and Reload messages.
- **States:** loaded, loading values, Main pebble, and working.
- **Light and dark:** as grouped list.
- **Phone and desktop:** on phone a full-screen page over the chat that paints under the status bar and home indicator, with its controls below them; the right panel on desktop.
- **Motion:** on phone the page slides in from the right with `smooth` and back out the same way, and the chat under it keeps its width. A pushed page slides in 24 px with `smooth` and fades with `overlay`.
- **Do:** show real counts.
- **Don't:** add Invite or per-pebble subscription rows, or let the page unfold or squeeze the chat.

## Edit pebble {#edit-pebble}

- **Source:** `apps/web/src/PebbleEditor.tsx`, `apps/web/src/ui/EditorSurface.tsx`, `apps/web/src/components/ui/tabs.tsx`, `apps/web/src/ui/Swoosh.tsx`, `apps/web/src/ui/pebble-profile-fields.tsx`
- **Anatomy:** a banner (the `rail` tone with the short `banner` swoosh behind the title and @handle), tab chips (Profile, Role, Tools & skills, Voice: the shared tabs' `chips` variant), then the big avatar and form fields. Save is primary, and unsaved changes guard the exit.
- **States:** clean, changed, saving, saved, conflict (changed elsewhere), and failed (fields kept).
- **Light and dark:** the banner uses the rail swoosh at its normal strength.
- **Phone and desktop:** a full page in place of the chat on desktop. A sheet sub-page on phone.
- **Motion:** tabs switch with a cross-fade over `motion-panel`.
- **Do:** use `PebbleProfileFields`, `ReportingField` and `RoleDetails`.
- **Don't:** lose edits on reconnect.

## New pebble and first run {#new-pebble}

- **Source:** `apps/web/src/NewPebble.tsx`, `apps/web/src/FirstRun.tsx`, `apps/web/src/WorkspaceSetup.tsx`, `apps/web/src/ExistingPebbleSetup.tsx`
- **Anatomy:** a choice between Create new and Add existing, each with one factual line, then profile fields, role and reporting, a model, and Create. First run adds owner sign-in and the Main pebble.
- **States:** choosing, editing, creating (progress), created (opens the chat), failed (fields kept), a draft kept until it's discarded, and blocked by the model: Create is disabled and the reason sits as muted text directly above the footer. While a phone keyboard is open the reason is out of sight, so the focused field has room.
- **Light and dark:** a sheet or dialog with grouped fields.
- **Phone and desktop:** a sheet on phone, a dialog on desktop.
- **Motion:** steps push with `smooth`.
- **Do:** show progress only for real steps, and say why Create is off without opening anything.
- **Don't:** promise setup before the server confirms it.

## Tasks board {#tasks-board}

- **Source:** `apps/web/src/work/WorkArea.tsx`, `apps/web/src/work/WorkHeader.tsx`, `apps/web/src/work/TaskMovement.tsx`
- **Anatomy:** a header with a round glass Back (phone), the board name and a new-task action, then columns by status (each with a count) of task cards. A card shows the title, the assignee avatar, priority, and related tasks.
- **States:** loading, loaded, empty column, dragging a card (drop marker), moving (pending), failed refresh (the board stays), and changed in Hermes.
- **Light and dark:** columns have no fill, so the swoosh stays whole behind them; cards on `card` with a hairline.
- **Phone and desktop:** columns scroll sideways with snapping on phone. Side by side on desktop.
- **Motion:** cards reflow with `gentle`, and a dragged card lifts to `gesture.lift-scale`.
- **Do:** keep native task priority and history.
- **Don't:** invent statuses Hermes doesn't have.

## Task editor and plans {#task-editor}

- **Source:** `apps/web/src/work/TaskEditor.tsx`, `apps/web/src/work/PlansArea.tsx`, `apps/web/src/work/PlanEditor.tsx`, `apps/web/src/work/TaskActivity.tsx`
- **Anatomy:** the title, status, assignee, priority, description, related tasks, and the activity history (comments, runs, movements). Plans list goals ("What should this plan achieve?") with their tasks.
- **States:** viewing, editing, saving, conflict, failed, and an empty plan.
- **Light and dark:** a sheet or dialog with grouped fields.
- **Phone and desktop:** a sheet on phone, a dialog or panel on desktop.
- **Motion:** as sheets.
- **Do:** show the real history from Hermes.
- **Don't:** discard work without DiscardChanges.

## Org chart {#org-chart}

- **Source:** `apps/web/src/OrgChart.tsx`, `apps/web/src/org/OrganizationDiagram.tsx`, `apps/web/src/org/layout.ts`
- **Anatomy:** fixed-size cards (avatar, "Name · Role") joined by reporting connectors, with zoom in, zoom out and fit controls in glass circles.
- **States:** loaded, hover (the card highlights), selected, zoomed, and a reporting change pending approval.
- **Light and dark:** cards on `card`, connectors in `border`.
- **Phone and desktop:** pinch and pan on phone, wheel and buttons on desktop.
- **Motion:** zoom changes take `motion-overlay`, or are instant under Reduce Motion.
- **Do:** keep connectors attached to card edges.
- **Don't:** let crews change reporting.
