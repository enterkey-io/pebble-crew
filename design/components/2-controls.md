# Controls

## Buttons {#buttons}

- **Source:** `apps/web/src/components/ui/button.tsx`, `apps/web/src/components/ui/icon-button.tsx`
- **Anatomy:** a label or an icon, or an icon plus a label, in variants: primary (`primary` fill), secondary (`secondary`), ghost (no fill), destructive (`destructive-solid` for the final step) round (a 34–40 px circle for Send, Approve and Deny), and glass header buttons (`glass` variant at `icon-float` size: 36 px, 44 px on phones) for Back, Close, Share, ••• and Call in every floating header.
- **States:** default, hover, pressed, focus-visible (a `ring` outline), disabled (reduced opacity, no pointer) and busy (a spinner replaces the icon, and the width stays the same).
- **Light and dark:** primary is white on dark and black on light. Never purple.
- **Phone and desktop:** at least 44 px targets on touch. Desktop can use 32 px.
- **Motion:** press scales to `gesture.press-scale` with `snappy`. Color changes take `motion-hover`.
- **Do:** use one primary action per view.
- **Don't:** restyle buttons with product CSS. Add a variant instead.

## Toggles and switches {#switches}

- **Source:** `apps/web/src/components/ui/switch.tsx`, `apps/web/src/components/ui/toggle.tsx`
- **Anatomy:** an iOS-style track and knob, with the label on the left of a grouped-list row and the switch on the right.
- **States:** off, on (a `primary` track), pressed (the knob widens), disabled, and pending (it moves at once and rolls back on failure).
- **Light and dark:** the off track is `input`, and the on track is `primary`.
- **Phone and desktop:** the same component: 32 × 18 px on desktop, 51 × 31 px with a 27 px knob on touch.
- **Motion:** the knob slides with `snappy`.
- **Do:** apply immediately. No Save button.
- **Don't:** use a switch for an action that needs confirmation.

## Segmented controls {#segmented}

- **Source:** `apps/web/src/components/ui/toggle-group.tsx`, `apps/web/src/components/ui/tabs.tsx`
- **Anatomy:** two to four equal segments on a glass or `secondary` track, with the selected segment raised.
- **States:** selected, hover, pressed, focus-visible, disabled.
- **Light and dark:** the selected segment is `primary`, or `card` on a light track.
- **Phone and desktop:** the same.
- **Motion:** the selected pill glides as one shared shape with `snappy`.
- **Do:** use it for views of the same content.
- **Don't:** use it for more than four options. Use chips or a select instead.

## Chips {#chips}

- **Source:** `apps/web/src/ui/Chips.tsx`, `apps/web/src/chat/SearchOverlay.tsx`
- **Anatomy:** fully rounded pills in a horizontally scrolling row, such as All, Media and Files, or Pebbles, Messages, Crews, Files and Routines.
- **States:** off (`secondary`), on (`primary`), pressed, focus-visible.
- **Light and dark:** as segmented controls.
- **Phone and desktop:** they scroll sideways on phone and wrap on desktop. On touch each chip takes a 44 px press (`touch-target`).
- **Motion:** the on state changes over `motion-hover`.
- **Do:** use them as single-select filters.
- **Don't:** use chips as buttons that run actions.

## Text fields {#inputs}

- **Source:** `apps/web/src/components/ui/input.tsx`, `apps/web/src/components/ui/textarea.tsx`, `apps/web/src/components/ui/field.tsx`, `apps/web/src/components/ui/input-group.tsx`
- **Anatomy:** a label above, the field (`input` hairline, `radius`), optional help text, and an error line in `destructive`.
- **States:** empty (a placeholder), filled, focus (a `ring` outline), invalid, disabled, read-only, and secret (masked, never stored in the browser).
- **Light and dark:** fields sit on `card` or `background`. Text is `foreground`.
- **Phone and desktop:** 44 px tall with text of 16 px or more on touch (`text-field`), so iOS doesn't zoom.
- **Motion:** none beyond the focus ring.
- **Do:** keep drafts across reconnects.
- **Don't:** clear a field when a save fails.

## Search field {#search-field}

- **Source:** `apps/web/src/chat/SearchOverlay.tsx`, `apps/web/src/components/ui/command.tsx`
- **Anatomy:** a glass pill with a magnifier icon and "Search" as the placeholder. A clear button appears while typing.
- **States:** idle, focused, typing, loading (the icon becomes a spinner), and no results.
- **Light and dark:** glass.
- **Phone and desktop:** the bottom bar on phone opens the search sheet. ⌘K opens the palette on desktop.
- **Motion:** the sheet or palette springs in with `smooth`.
- **Do:** say "Search stays on your server" in the empty state.
- **Don't:** send each letter to the server. Pebble matches are local and instant; content search waits for a short pause.

## Selects and comboboxes {#selects}

- **Source:** `apps/web/src/components/ui/select.tsx`, `apps/web/src/components/ui/combobox.tsx`, `apps/web/src/components/ui/native-select.tsx`
- **Anatomy:** a trigger showing the current value with a chevron, which opens a list (grouped where useful) with a check on the chosen item.
- **States:** closed, open, highlighted item, selected, disabled, and empty search.
- **Light and dark:** the list is `popover`, and the highlighted item is `accent`.
- **Phone and desktop:** inside a grouped list on phone, the row shows the value and pushes a choice page.
- **Motion:** the list opens with `smooth` and fades over `motion-overlay`.
- **Do:** show the current value on the trigger.
- **Don't:** use a select for two options. Use a switch or segmented control.

## Sliders, checkboxes and radios {#sliders}

- **Source:** `apps/web/src/components/ui/slider.tsx`, `apps/web/src/components/ui/checkbox.tsx`, `apps/web/src/components/ui/radio-group.tsx`
- **Anatomy:** a slider (track, fill, knob, value label), a checkbox (box and label), and radios (a dot and a label per option).
- **States:** default, hover, focus-visible, checked or selected, disabled, and indeterminate (checkbox).
- **Light and dark:** fills are `primary`, and unfilled parts are `input`.
- **Phone and desktop:** 44 px rows on touch, with a 20 px checkbox that takes a 44 px press.
- **Motion:** checks draw over `motion-hover`. The knob follows the finger directly.
- **Do:** label every control.
- **Don't:** use checkboxes for settings that apply immediately. Use switches.

## Model and voice pickers {#pickers}

- **Source:** `apps/web/src/chat/ModelPicker.tsx`, `apps/web/src/voice/VoiceOptions.tsx`, `apps/web/src/components/ai-elements/model-selector.tsx`
- **Anatomy:** a compact trigger showing the current model or voice. It opens a searchable, grouped list with a provider label per group.
- **States:** current, loading the list, empty search ("No models"), unavailable model (shown with a reason), and switching.
- **Light and dark:** `popover` list, with `muted-foreground` group labels.
- **Phone and desktop:** a sheet on phone and a popover on desktop.
- **Motion:** as selects.
- **Do:** show the exact model name.
- **Don't:** invent model descriptions or prices.

## Avatar and shape picker {#avatar-picker}

- **Source:** `apps/web/src/AgentPicker.tsx`, `apps/web/src/ui/pebble-profile-fields.tsx`, `apps/web/src/avatar-lab/engine.ts`
- **Anatomy:** a large preview avatar, a shape row, a color row (Snow and the avatar colors) and a photo option.
- **States:** selected shape and color, photo uploaded, photo then shape, saving, and saved.
- **Light and dark:** swatches keep a hairline so Snow reads on white.
- **Phone and desktop:** a grid on both, wrapping on phone.
- **Motion:** the preview morphs between shapes with `smooth`.
- **Do:** use `PebbleProfileFields` in every profile flow.
- **Don't:** use avatar colors for interface states.

## Tooltips and keyboard hints {#tooltips}

- **Source:** `apps/web/src/components/ui/tooltip.tsx`, `apps/web/src/components/ui/kbd.tsx`
- **Anatomy:** a small `popover` label, with an optional key hint (⌘K, ⌘1–9, Alt+Arrow).
- **States:** hidden, showing (after a short delay), instant (when moving between icons).
- **Light and dark:** `popover` with `popover-foreground`.
- **Phone and desktop:** desktop only. Touch uses visible labels instead.
- **Motion:** fades over `motion-overlay`.
- **Do:** add one to every icon-only button on desktop.
- **Don't:** put essential information only in a tooltip.
