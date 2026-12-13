# States

## Empty states {#empty}

- **Source:** `apps/web/src/components/ui/empty.tsx`, `apps/web/src/work/PlansArea.tsx`
- **Anatomy:** a small icon in a `muted` circle, a short title, at most one line of text, and one action when one helps.
- **States:** first use (with an action), filtered to nothing ("No results"), and nothing yet ("No files yet").
- **Light and dark:** muted icon and text, no illustration.
- **Phone and desktop:** centered in the space it replaces.
- **Motion:** fades in over `motion-panel`.
- **Do:** say what will appear here.
- **Don't:** write marketing copy or tips.

## Loading {#loading}

- **Source:** `apps/web/src/components/ui/skeleton.tsx`, `apps/web/src/components/ui/spinner.tsx`, `apps/web/src/components/ui/loading-bar.tsx`
- **Anatomy:** skeleton shapes where content will be (rows, thumbnails, bubbles), a spinner inside the control that's busy, and a thin loading bar at the top of a panel for longer reads.
- **States:** waiting, slow (the bar appears after a short delay), done, and failed (it becomes an error).
- **Light and dark:** skeletons use `muted` with a slow shimmer.
- **Phone and desktop:** the same.
- **Motion:** shimmer and spinner stop under Reduce Motion. Content replaces skeletons with a fade over `motion-overlay`.
- **Do:** keep layout stable while loading.
- **Don't:** block the whole screen for a partial load.

## Errors and retry {#errors}

- **Source:** `apps/web/src/work/WorkReadError.tsx`, `apps/web/src/chat/ConversationAttention.tsx`
- **Anatomy:** a short reason in `foreground`, the detail in `muted-foreground`, and a Retry button. Inline errors sit where the content failed.
- **States:** retryable, retrying, permanent (with what to do), and recovered (fades out).
- **Light and dark:** `destructive` for the icon only, not the panel.
- **Phone and desktop:** the same.
- **Motion:** none beyond a fade.
- **Do:** keep the last good content visible behind a failed refresh.
- **Don't:** clear the screen to show an error.

## Disabled and offline {#disabled}

- **Source:** `apps/web/src/components/ui/button.tsx`, `apps/web/src/chat/ConversationInput.tsx`
- **Anatomy:** reduced-opacity controls with no hover. Offline keeps drafts and shows the connection state in words.
- **States:** disabled with a reason (tooltip or help text), offline, and read-only.
- **Light and dark:** the same opacity in both.
- **Phone and desktop:** the same.
- **Motion:** none.
- **Do:** say why something is disabled when it isn't obvious.
- **Don't:** hide controls that will come back.
