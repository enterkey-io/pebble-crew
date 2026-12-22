# Chat

## Message bubbles {#bubbles}

- **Source:** `apps/web/src/components/ui/bubble.tsx`, `apps/web/src/components/ai-elements/message.tsx`, `apps/web/src/MessageBody.tsx`, `apps/web/src/chat/bubble-color.ts`
- **Anatomy:** your messages are on the right in the `owner` bubble (charcoal in dark, black in light, or the Pebble color when that setting is on). Pebble messages are on the left in the grey `bubble-pebble`. Group chats add the author's name above a run of messages. Bubbles hold Markdown, code blocks with Copy, mentions, images and files. Reactions sit on the lower outside corner.
- **States:** sending (slightly faded), sent, failed (a retry line), streaming (text grows, no per-word animation), edited by a reaction, and selected (lifted, during a long-press).
- **Light and dark:** see the Chat tokens. Code blocks use `card` with a hairline.
- **Phone and desktop:** up to 85% wide on phone and 75% on desktop. Text is `text-chat`.
- **Motion:** your bubble rises out of the composer and scales from 0.96. Replies fade and rise once with `smooth`.
- **Do:** group consecutive messages from one author.
- **Don't:** print a time or an action row under every message.

## Times, day labels and the NEW divider {#timeline}

- **Source:** `apps/web/src/chat/Transcript.tsx`, `apps/web/src/chat/time-markers.ts`, `apps/web/src/chat/unread-divider.ts`
- **Anatomy:** a centered `text-caption` time in `muted-foreground` ("Today 9:41", "Yesterday 18:02", "Mon, Dec 8 10:15"). The NEW divider is a thin `unread` line with NEW in the middle.
- **States:** a time shows before the day's first message or after `chat.time-gap-minutes` of quiet. NEW shows above the first unread message when the chat opens and stays until you leave.
- **Light and dark:** muted text. NEW uses `unread` at full strength for the label and half for the line.
- **Phone and desktop:** the same.
- **Motion:** none. NEW is placed once when the chat opens (from the server's saved read position) and goes away when you leave.
- **Do:** put the exact time of any message in its menu.
- **Don't:** show seconds or time zones.

## Message actions {#message-actions}

- **Source:** `apps/web/src/chat/MessageActions.tsx`, `apps/web/src/chat/MessageFocus.tsx`, `apps/web/src/chat/Transcript.tsx`, `apps/web/src/chat/MessageReactions.tsx`, `apps/web/src/ui/primitives.tsx`
- **Anatomy:** on desktop hover, a small icon row beside the bubble: react (emoji), reply, ••• (Copy, sent time). A long-press on touch, or a right-click on desktop, opens the focus view: the bubble lifts, the rest dims (and blurs on desktop), a reaction strip sits above and a menu (Reply, Copy, sent time) below. A right-click on selected text keeps the browser's menu. On touch the icon row is out of sight but stays reachable for screen readers.
- **States:** hidden, hover row, menu open, focus view open, reacted (your reaction shown on the bubble), and unavailable (pending messages have no actions).
- **Light and dark:** icons in `muted-foreground`. The strip and menu are glass and `popover`.
- **Phone and desktop:** hover and right-click on desktop. Long-press (`gesture.long-press-ms`) on touch.
- **Motion:** while the hold builds, the bubble shrinks to `gesture.press-scale` toward its own side. The lift then goes from there to `gesture.lift-scale` with `pop`, and the bubble leaves its place while it is lifted. The strip and menu grow from `gesture.pop-scale` out of the corner next to the bubble with `pop`, and the dimmed backdrop fades over `motion-hover`. Phones dim without blur, which costs too much per frame. The view slides the bubble only as far as it must to keep the strip and menu on screen, and clips a very tall bubble. Escape or a tap on the backdrop closes it.
- **Do:** keep the same actions on every platform.
- **Don't:** keep action rows visible when not hovering.

## Reactions {#reactions}

- **Source:** `apps/web/src/chat/MessageReactions.tsx`, `apps/web/src/chat/reactions.ts`
- **Anatomy:** emoji with counts in a transparent row on the bubble's lower outside corner. The picker is a horizontal glass strip.
- **States:** none, yours, someone else's, both, and arriving while a reply streams.
- **Light and dark:** transparent, borderless and shadowless on the bubble.
- **Phone and desktop:** the picker stays inside the screen on phone.
- **Motion:** a new reaction pops from 0.8 with `snappy`.
- **Do:** let pebbles react too.
- **Don't:** add borders or fills to reactions.

## Reply quote {#reply-quote}

- **Source:** `apps/web/src/chat/ConversationInput.tsx`, `apps/web/src/chat/reply-quote.ts`
- **Anatomy:** a glass chip just above the composer with a reply glyph, a one-line excerpt of the quoted message, and ✕. The placeholder becomes "Reply…". Escape removes the quote. It is sent as a Markdown quote above your text.
- **States:** none, quoting, sent (the quote travels with your message), and removed.
- **Light and dark:** glass, with `muted-foreground` text.
- **Phone and desktop:** the same.
- **Motion:** none yet. The chip appears in place.
- **Do:** keep one quote at a time.
- **Don't:** thread messages. Replies stay in the timeline.

## Composer {#composer}

- **Source:** `apps/web/src/chat/ConversationInput.tsx`, `apps/web/src/components/ai-elements/prompt-input.tsx`, `apps/web/src/chat/ComposerAction.tsx`, `apps/web/src/voice/Dictation.tsx`
- **Anatomy:** a glass pill. + on the left (photos, files, commands), the field in the middle, and then the mic for dictation and one action spot on the right. While the field is empty the action folds away and only the mic shows. As soon as you type it grows back as a white Send circle beside the mic, and it turns into Stop while a pebble works. Calls start from the chat header, not here. Attachments show as chips above the field, and the model picker sits beside +.
- **States:** empty, typing, multi-line (grows to a limit), with attachments, uploading, dictating (live words), sending, working (Stop), offline (disabled, draft kept), and quoting.
- **Light and dark:** `composer` fill with a `composer-border` hairline and glass blur.
- **Phone and desktop:** above the keyboard and safe area on phone (16 px or more text). Centered under the transcript on desktop.
- **Motion:** the folded action grows to its full circle from 0.6 scale over `motion-overlay` on `ease-out`, and folds the same way. Send and Stop swap glyphs in place: the old one fades over `motion-hover` while the new one scales up from 0.6. Reduce Motion skips the fold. Height changes spring with `smooth`.
- **Do:** keep the field and the action centers aligned.
- **Don't:** add buttons to the right of the action spot.

## Progress line and activity {#activity}

- **Source:** `apps/web/src/chat/ActivityLine.tsx`, `apps/web/src/components/ai-elements/tool.tsx`, `apps/web/src/components/ai-elements/chain-of-thought.tsx`, `apps/web/src/components/ai-elements/activity-icons.ts`
- **Anatomy:** a "••• caption" line under the last message while a pebble works ("Reading files"). Tool and activity rows collapse into a group with operation icons, and expand to show each step.
- **States:** working (a shimmering caption), settled (the caption fades), expanded, collapsed, failed step, and reduced motion (no shimmer).
- **Light and dark:** `muted-foreground` text, with no fill.
- **Phone and desktop:** the same.
- **Motion:** captions cross-fade over `motion-hover`. The lane never jumps when work ends.
- **Do:** keep captions short and factual.
- **Don't:** revive an old caption for a new run.

## Approval and request cards {#approval-cards}

- **Source:** `apps/web/src/components/ai-elements/confirmation.tsx`, `apps/web/src/chat/ConversationRequests.tsx`, `apps/web/src/chat/RequestReview.tsx`, `apps/web/src/chat/QuestionCards.tsx`, `apps/web/src/chat/SecretCards.tsx`
- **Anatomy:** a `card` with an 18 px radius. A title says what the pebble wants ("Run a command?"), then the details (the command in mono, a role change, a question with options, or a secret field), then round ✕ and ✓ buttons on the right, or the choices.
- **States:** pending, approving, approved (collapses to a one-line receipt), denied, dismissed and withdrawn (removed), blocked (the reason plus Dismiss), failed (the receipt plus the reason), and session or always scopes where native offers them.
- **Light and dark:** `card` with a hairline. ✓ is `primary`, and ✕ is `secondary`.
- **Phone and desktop:** full width in the transcript on phone, the transcript column on desktop.
- **Motion:** cards rise in with `smooth`. Receipts collapse height with `gentle`.
- **Do:** let each card stand alone. Approving one never strands the others.
- **Don't:** offer broader permission scopes than the request.

## Voice call bar {#voice-bar}

- **Source:** `apps/web/src/voice/VoiceCallBar.tsx`, `apps/web/src/voice/VoicePanel.tsx`, `apps/web/src/components/ai-elements/audio-activity.tsx`
- **Anatomy:** a glass bar with the pebble's avatar, an audio-activity meter, the elapsed time, mute and end.
- **States:** connecting, live, muted, speaking (the meter moves), ended, and failed (the reason).
- **Light and dark:** glass. End is `destructive-solid`.
- **Phone and desktop:** above the composer on both.
- **Motion:** the bar slides down with `smooth`. The meter follows the audio directly and stays still under Reduce Motion.
- **Do:** start calls from the round Call button at the right of the chat header.
- **Don't:** put a second call button in the composer.
