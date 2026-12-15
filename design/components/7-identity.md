# Identity

## Pebble avatars {#avatars}

- **Source:** `apps/web/src/AgentAvatar.tsx`, `apps/web/src/avatar-lab/engine.ts`, `apps/web/src/avatar-lab/renderer.ts`, `apps/web/src/ui/avatar-status.ts`
- **Anatomy:** the pebble's shape in its color (or a photo cropped to the shape) with eyes, plus an optional presence badge: a blue dot (unread), gold (attention), or a breathing face (active). Phone home rows show unread at the row's end instead, so their faces carry only attention and active.
- **States:** resting (it looks around and blinks), tracking (eyes follow the hovered row), active (breathing), attention, unread, and photo.
- **Light and dark:** avatar colors are the pebble's own and never change with the theme. In light every drawn pebble has a hairline edge in `border` behind its fill; it only shows on pale colors such as Snow, which would otherwise vanish on the light page.
- **Phone and desktop:** 88 px pins on the phone home (56 px on desktop), 44 px rows on the phone and 40 px on desktop, 28 px in the header pill, 22 px in mentions.
- **Motion:** idle motion is slow and stops under Reduce Motion. Eye tracking eases with `gentle`.
- **Do:** use the avatar wherever a pebble is named.
- **Don't:** recolor avatars to show state.

## Your photo and group faces {#owner-photo}

- **Source:** `apps/web/src/OwnerPhoto.tsx`, `apps/web/src/ui/CrewFaces.tsx`
- **Anatomy:** your photo is a circle, with initials when there's no photo. Group faces are two or three overlapping avatars with +N.
- **States:** photo, initials, uploading, and group sizes.
- **Light and dark:** overlaps keep a 2 px ring in the surface color.
- **Phone and desktop:** the same.
- **Motion:** none.
- **Do:** keep your photo out of pebble shapes.
- **Don't:** show more than three faces.

## Names, roles and badges {#labels}

- **Source:** `apps/web/src/ui/RoleLabel.tsx`, `apps/web/src/components/ui/badge.tsx`
- **Anatomy:** "Name · Role" on one line, with the role in `muted-foreground`. Badges are small rounded labels for counts and states (Main, Draft, New).
- **States:** full, truncated (the role truncates first), and badge variants: neutral, `attention`, `success`, `destructive`.
- **Light and dark:** text only for roles. Badges use `secondary`, or the status color as text.
- **Phone and desktop:** the same.
- **Motion:** none.
- **Do:** use the role the owner gave.
- **Don't:** use filled colored chips for roles.
