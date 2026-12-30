# Pebble Crew design system

This is the source of truth for how Pebble Crew looks, moves and behaves. Every
interface change follows it. If a change needs something this file doesn't
cover, add the rule here first in the same pull request, then record the
decision in [docs/UI_STANDARDS.md](docs/UI_STANDARDS.md).

- **Values:** [design/tokens.json](design/tokens.json) holds every color, size, curve and timing. It's platform-neutral: the web app reads it now, and the native Mac and iOS app will read it later.
- **Reference:** [docs/design/index.html](docs/design/index.html) has one section per part, with live examples and the approved screens. It's generated from the tokens, so it can't drift.
- **Run `npm run tokens`** after you edit the tokens. It regenerates `apps/web/src/ui/tokens.css` and the reference page, and `check:ui` fails if either is stale.

The owner approved this direction on 2026-12-13, and it is rolling out in releases. Where the app doesn't match this file yet, this file wins, and new work moves the app toward it. The reference screens set the look only. Pebble Crew's own features are mapped onto that look, and features that only exist in the reference product are left out.

## 1. Principles

1. **Black and quiet.** The dark theme is pure black and the light theme is cool white. Content leads, and chrome steps back.
2. **One hue.** The deep-purple swoosh is the only color in the interface chrome. Selection, focus, hover and status stay neutral. Avatar colors belong to each pebble, not to the theme.
3. **Float, don't frame.** Controls are glass pills and circles floating over content, not bordered toolbars. Lists are grouped rows on cards, not tables.
4. **Motion is the feedback.** Things follow the finger, can be interrupted, and settle on a spring. Nothing just appears.
5. **Short copy.** Labels are one or two words, and states are plain facts.
6. **Pebble Crew features only.** Never copy a reference product's screens, branding or features. Map our features onto the patterns.

## 2. Color

Use only the semantic tokens (`bg-background`, `text-muted-foreground`, `var(--bubble-owner)` and so on). Never write hex values in components.

| Group          | Tokens                                                                                           | Rule                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Surfaces       | `background`, `rail`, `card`, `popover`, `secondary`, `muted`, `accent`, `composer`, `surface-*` | `background` is the page. Each step up is slightly lighter in dark and whiter in light.       |
| Text and lines | `foreground`, `muted-foreground`, `secondary-foreground`, `border`, `input`, `ring`              | Muted text must keep at least 4.5:1 contrast on its surface. Hairlines, never heavy borders.  |
| Primary        | `primary`, `primary-foreground`                                                                  | White on dark and black on light. Used for Send, Approve and the selected chip. Never purple. |
| Chat           | `bubble-owner`, `bubble-owner-foreground`, `bubble-pebble`                                       | Your bubble is charcoal in dark and black in light. Pebble bubbles are a quiet grey.          |
| Glass          | `glass`, `glass-border`, `shadow-glass`                                                          | Only for floating controls. See section 5.                                                    |
| Status         | `unread` (blue), `attention` (gold), `success`, `destructive`                                    | Small dots, badges and text only. Never a large fill.                                         |

Both themes are designed together. A change to one theme ships with its pair.

### Swoosh

- One ribbon sweeps down through the sidebar (`rail`) and continues faintly behind the conversation (`backdrop`). Its geometry is `swoosh-shape` in the tokens, and its colors and strength are the `swoosh-*` tokens.
- It's decoration only. It's hidden from assistive technology, takes no input, and always sits below content.
- It drifts slowly (`swoosh-drift`, 40 s, alternating) with enough travel that you can see it move if you watch for a few seconds, and stands still under Reduce Motion.
- It stays put on screen. The sidebar list scrolls over it, even when the page itself scrolls (installed iPhone app).
- Its thin second stripe stays visible next to the main one; the main stripe is narrow and soft, never a bold band.
- Don't add new swooshes, gradients or purple accents anywhere else. Other surfaces, such as a pebble's banner or the app icon, reuse the same shape and colors.
- In dark mode it must stay dim. If it competes with text, lower its strength token. Don't change the color.
- The two placements are tuned separately. `swoosh-rail-strength` sets the sidebar and `swoosh-backdrop-strength` sets the chat, and the chat's ribbon is always a visibly fainter echo of the sidebar's (about half to 80% of its contrast), never gone. Fix a too-strong sidebar with the rail strength alone. Don't dim the shared colors, which fades both.
- A phone's chat page is tall and narrow, so the backdrop has its own `phone` geometry: a ribbon from the left edge down to the bottom right, edge to edge with no fade mask. The wide desktop geometry would leave only its faded ends on a phone.

## 3. Type

- Use the system UI font (SF Pro on Apple). The wordmark is always Caprasimo, which the owner chose by hand. Every surface, including docs and mockups, loads the shipped `apps/web/src/assets/fonts/Caprasimo-Regular.ttf`, never a fallback serif. Don't change it.
- The sizes are tokens: `text-caption`, `text-meta` (secondary lines), `text-ui` (menus, buttons), `text-chat` (messages), `text-field`, `text-composer`, and for the chat list `text-list-title` ("Name · Role"), `text-list-preview`, `text-list-time`, `text-section` and `text-pin`.
- Phones use the larger sizes below 768 px, matching iOS: 17 px for list names and messages, 15 px for previews and times. Inputs are never smaller than 16 px on touch, so iOS doesn't zoom.
- Names read as "Name · Role" in one line. A role is text, not a filled chip.

## 4. Shape and spacing

- The base radius is `radius` (10 px). Derived sizes are sm (radius − 4), md (radius − 2), lg (radius) and xl (radius + 4).
- Bubbles, cards and sheets use about 18 px. Pills, chips, search, the composer and round buttons are fully rounded.
- Spacing uses a 4 px grid. Rows are 44 px or taller on touch.
- On touch, fields and selects are 44 px tall, and a switch has iOS proportions (51 × 31 px). A control that is drawn smaller, such as a chip, tab, checkbox or segment, uses the shared `touch-target` utility, which gives it a 44 px press area without moving anything.
- Grouped lists are card-colored rounded groups, with hairline dividers between rows. The row's value (a count, a status, the current choice) is shown on the right in muted text.

## 5. Glass and elevation

- Floating controls are glass: the name pill, the details button, the composer, search, the + menu, the chips bar and the ⌘K palette. Glass means `glass` fill, a `glass-border` hairline, `shadow-glass`, and a 20 px backdrop blur.
- Header controls are round glass buttons (`icon-float`: 36 px, 44 px on phones) with the icon in `foreground`: Back, Close, Share, ••• and Call. Every page header uses them, so the chat, pebble details, Settings and the Org chart share one look.
- Glass floats over content that scrolls under it. Don't nest glass in glass.
- Sheets and menus use `popover`. Only overlays get shadows, and cards in the page stay flat.

## 6. Iconography and app icon

- Use Lucide icons through the shared kit, at 16 to 20 px with a 1.75 stroke, in `foreground` or `muted-foreground`.
- Icon-only buttons need an accessible name and a tooltip on desktop. The tooltip answers a hover or keyboard focus, never focus that a page hands over after a click.
- **App icon:** a white pebble with eyes on black. It fills the tile and bleeds off the left and bottom edges, with the app's rail swoosh barely visible behind it. The source is `apps/web/public/icons/pebble.svg`. `scripts/build-app-icons.mjs` renders the 180, 192 and 512 px PNGs used by the favicon, the Apple touch icon and the web manifest.

## 7. Components

Build with the owned shadcn/Radix kit in `apps/web/src/components`. Add a variant to a shared component rather than restyling it in place.

The component library lives in `design/components/`, one file per group, with one entry per part of the app. Each entry names its source files and covers anatomy, states, light and dark, phone and desktop, motion, and do and don't. `design/examples/<id>.html` holds its live example, which the [reference page](docs/design/index.html) renders in both themes. `npm run tokens` validates every entry (required fields, unique ids, source paths that exist) and `check:ui` fails when one is missing a field or the page is stale.

| Group      | Parts                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Navigation | phone, desktop and narrow sidebars, sidebar header, account button, pins, sections, rows, drag and reorder, mode switch, startup  |
| Controls   | buttons, switches, segmented control, chips, inputs, search field, selects, sliders, pickers, avatar picker, tooltips             |
| Lists      | grouped lists, search results, media library grid, files, routines, tools and skills, settings, connections, devices, suggestions |
| Chat       | bubbles, timeline (times and NEW divider), message actions, reactions, reply quote, composer, activity, approval cards, voice bar |
| Surfaces   | chat header, sheets, details panel, dialogs, menus, command palette, image viewer, document reader, computer view, toasts         |
| States     | empty, loading, errors, disabled                                                                                                  |
| Identity   | avatars, owner photo, labels and badges                                                                                           |
| Screens    | settings, pebble details, edit pebble, new pebble, tasks board, task editor, org chart                                            |

When you add or change a UI part, update its entry and example in the same change. A new part gets a new entry.

## 8. Interaction patterns

- **Chat times:** a centered time shows only before the day's first message or after `chat.time-gap-minutes` (60) of quiet. There are no per-message times. The exact time is in the message menu.
- **NEW divider:** a thin `unread` line labeled NEW sits above the first unread message when you open a chat.
- **Message actions, desktop:** hovering a message shows a small icon row beside the bubble: react (emoji), reply, and ••• (Copy). Right-click opens the same menu.
- **Message actions, touch:** the bubble gives under the finger (`gesture.press-scale`) while the hold builds, then at `gesture.long-press-ms` it pops up, the rest dims, and the reaction strip and the menu spring out of its corner.
- **Holds own the touch:** once a hold fires, that finger never selects text, scrolls, swipes pages or clicks on release. This lives in one place, `ui/long-press.ts` with `ui/touch-claim.ts`. A surface that opens under a held finger is not selectable.
- **Loading screen:** the flat brand pebble (white on black in dark, black on white in light, no shading) hops eagerly in the center over the swoosh. It is the same from the first frame; it does not wait for the Main pebble. On iPhone the Home Screen launch image is this screen's dark first frame (background and swoosh, before the pebble fades in), one per iPhone size, drawn by `scripts/build-launch-screens.mjs`; redraw them when this screen, the swoosh or the background changes. iOS fixes the launch image when the app is added to the Home Screen and never swaps it for the app's appearance, so it is always dark: in Light (or System on a light phone) the installed app starts on that dark frame and crossfades into light once the page has painted.
- **Composer action:** while the field is empty, the action folds away and only the mic shows. As soon as you type, a white Send circle grows in beside the mic. While a pebble works, it becomes Stop. Calls start from the round Call button in the chat header, never from the composer.
- **Composer menus:** slash commands, mentions and the model picker open just above the composer, at its width, floating over the conversation. They never push the messages. A command's result stays in the message stream where it ran; a model switch is one line.
- **Reply:** puts a short quote chip of that message above the composer, and the placeholder becomes "Reply…". ✕ removes it. The quote is sent with your message. Messages are not threaded.
- **Swipe between pages (phone):** in the installed app, a horizontal drag anywhere moves between home and the open chat, both ways. Both pages follow the finger; on release they settle on the page a drag past half (`gesture.swipe-commit-fraction`) or a flick points to, taking only the time the distance left needs. Vertical scrolling, text fields, open menus and content that still scrolls sideways keep the touch.
- **Press:** rows and buttons highlight after `gesture.press-delay-ms` (so scrolling doesn't flicker) and scale to `gesture.press-scale`.
- **Reorder:** drag whole rows and section headers. On touch, hold, then move the same finger. There are no grip handles. Keyboard users press Alt+Arrow.
- **Search:** a full-width glass bar at the bottom of the phone home screen, or a ⌘K palette on desktop. It finds pebbles first. Each keystroke filters your pebbles and crews by name and role on the device, instantly, and those matches sit at the top so one tap or Enter opens the chat. Content search (messages, files, routines) runs on your server after a short pause and fills in below. When no pebble matches, the content results take the whole list. Kind chips narrow the results.
- Every click either does the labeled thing or shows its real pending or failed state.

## 9. Motion

- **Engine:** the `motion` library. Spring and timing values come only from the tokens (`spring.*`, `motion-*`, `ease-out`). Don't add one-off timings.
- **Springs move things:** `pop` for what a hold brings up (it overshoots a little, from `gesture.pop-scale`); `snappy` for presses, toggles, chips and folding sidebar sections (rows fade in place while the sections below glide); `smooth` for opening chats, sheets and menus; `gentle` for list entry, reflow and the swoosh.
- **Durations only fade and recolor:** `motion-hover` 120 ms, `motion-overlay` 160 ms, `motion-panel` 240 ms, `motion-slow` 360 ms. List rows stagger by `motion-stagger` (first 10 rows only).
- Animate only transform and opacity, so motion holds 60 fps.
- Gestures follow the finger and can be interrupted. Swipe-back commits past `gesture.swipe-commit-fraction` of the width or on a fast flick, and otherwise springs back. Sheets drag down to dismiss, with velocity. Release speed is read when the finger lifts, so a pause before lifting cancels a flick.
- **Sending:** your bubble rises out of the composer. Replies fade and rise once. Streaming text doesn't animate per word.
- **Loading:** the shell fades in, pins scale up with a stagger, and rows rise 8 px. Nothing pops in.
- **Reduce Motion:** movement becomes a short fade, and the swoosh stands still.

## 10. Layouts

- **Phone:** the home screen has a centered wordmark, your photo (with the connection badge) at the top left and + at the top right. Below that come the pins, the chat sections with "Name · Role" rows (time and preview), and the floating search bar. Home is the root page: opening the app lands on it, and a chat pushes in from the right; Back returns home. A chat link or a tapped alert opens its chat pushed over home, and tapping the chat that is already open brings it back as it was, without reloading. Its header has a round Back button (it widens to show how many other chats are unread), the floating name pill, whose "Name · Role" is one line that truncates at its end, and Call on the right. Pebble details are a full-screen page that slides over the chat from the right, with round Back, Share and ••• buttons, and slides back out the same way; the chat underneath keeps its width. Settings and Search are sheets.
- **Closing returns you.** On a phone, Settings and the Org chart are pages: closing one returns to where it was opened, home or a chat. Dialogs float over the page they were opened from and never navigate away from it.
- **Desktop:** its own layout, not a stretched phone.
  - A persistent sidebar holds compact pins, quiet section labels and two-line rows without times. Search and + are at the top, and you and your status are at the bottom.
  - The chat is in the center. Pebble details open in a right panel. Edit pebble is a full page.
  - A window narrower than 1024 px folds the sidebar into a 72 px avatar rail until you choose; the collapse and expand buttons switch it, and the choice is remembered.
- The [reference page](docs/design/index.html#screens) shows the approved screens for both.

### Safe areas

- **One place.** `ui/foundation.css` is the only code that reads the device insets. Every screen uses what it defines, and the UI contract check fails if a screen reads the top inset itself.
- **The status band** owns the status bar zone. It is a static element at the top of `index.html`: an opaque, full-width strip as tall as the top inset (`--status-band-height`), painted in the color of the screen under it (`--status-surface`: the rail on the phone home, the page background elsewhere). iOS 26 blurs about 105 pt down from the top of an installed app unless a fixed, opaque, full-width box covers its top edge. The band is that box, so nothing at the top is ever blurred, and content scrolls under a solid strip.
- **Screens** reserve both zones with the `safe-screen` utility (`safe-screen-top` and `safe-screen-bottom` for one side): the phone home and chat pages, pebble details, sheets and full-screen dialogs. A sticky bar sticks at `--status-band-height`.
- **Overlays** sit above the band. A dimmed overlay dims the band with everything else, and a full-screen sheet paints the zone in its own color.
- No control or floating overlay enters the status bar, the Dynamic Island or the home indicator area. Touch targets are at least 44 px.
- The [safe-area check](test/chat-workspace/safe-area.spec.ts) walks every phone screen in light and dark: home, chat, pebble details and its pages, search, each Settings tab, the Org chart and Edit pebble.

## 11. Do and don't

| Do                                                       | Don't                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------ |
| Use semantic tokens and shared kit components            | Write hex values, one-off shadows or one-off timings in components |
| Keep purple to the swoosh                                | Use purple for selection, focus, links or buttons                  |
| Float glass controls over content                        | Add bordered toolbars, header bars or extra chrome                 |
| Show times only at gaps and in the message menu          | Print a time under every message                                   |
| Put message actions on hover, long-press and right-click | Add always-visible action rows                                     |
| Design dark and light together                           | Ship a change that was only checked in one theme                   |
| Animate with token springs, transform and opacity        | Animate layout properties, or ignore Reduce Motion                 |
| Map Pebble Crew features onto the patterns               | Copy reference screens, branding or features we don't have         |

## 12. Changing the system

1. Change `design/tokens.json` or this file, then run `npm run tokens`.
2. Add a decision entry to `docs/UI_STANDARDS.md` with the reason and the evidence.
3. Check settled desktop and phone screenshots in both themes, and run `npm run check`.
4. Show the owner visual changes as images. The change doesn't wait for a reply ([Pull requests](docs/PULL_REQUESTS.md)).
5. After a release, the owner reviews it live and asks for adjustments one at a time. Each adjustment changes this system and the app together in one PR.
