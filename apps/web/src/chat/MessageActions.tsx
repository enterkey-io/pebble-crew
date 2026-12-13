import { Copy, Reply } from 'lucide-react';
import type { MessageReaction } from './reactions';
import { IconButton } from '../components/ui/icon-button';
import { Menu } from '../ui/primitives';
import type { MenuItem } from '../ui/primitives';
import { ReactionPicker } from './MessageReactions';
import type { ReactionAction } from './MessageReactions';

const sentFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** The items of a message's ••• menu: Copy, then when it was sent. */
export function messageMenuItems(text: string, sent: Date | undefined): MenuItem[] {
  return [
    ...(text.trim()
      ? [{ label: 'Copy', icon: Copy, action: () => void navigator.clipboard.writeText(text) }]
      : []),
    ...(sent
      ? [
          {
            label: `Sent ${sentFormat.format(sent)}`,
            action: () => {},
            disabled: true,
            separatorBefore: !!text.trim(),
          },
        ]
      : []),
  ];
}

/**
 * Message actions (DESIGN.md, Message actions): react, reply and •••.
 * Desktop shows them on hover beside the bubble.
 */
export function MessageActions({
  id,
  text,
  sent,
  reactions,
  onReact,
  canReact,
  onReply,
}: {
  id: string | undefined;
  text: string;
  sent: Date | undefined;
  reactions: MessageReaction[];
  onReact: ReactionAction | undefined;
  canReact: boolean;
  onReply: (() => void) | undefined;
}) {
  const items = messageMenuItems(text, sent);
  return (
    <>
      {onReact && id && (
        <ReactionPicker id={id} reactions={reactions} onReact={onReact} disabled={!canReact} />
      )}
      {onReply && <IconButton label="Reply" icon={Reply} onClick={onReply} />}
      {items.length > 0 && (
        <Menu label="More message actions" placement="row-actions" items={items} />
      )}
    </>
  );
}
