import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { Message as Frame, MessageContent, MessageHeader, MessageFooter } from '../ui/message';
import { Bubble, BubbleContent, BubbleReactions } from '../ui/bubble';
export type MessagePhase = 'pending' | 'live' | 'committed' | 'failed' | 'cancelled';
export function Message({
  id,
  role,
  state,
  author,
  children,
  metadata,
  actions,
  reactions,
  style,
  className,
  bubbleProps,
}: {
  id: string;
  role: 'user' | 'agent' | 'member';
  state: MessagePhase;
  author?: ReactNode;
  children: ReactNode;
  metadata?: ReactNode;
  actions?: ReactNode;
  reactions?: ReactNode;
  style?: CSSProperties | undefined;
  className?: string;
  /** Gesture handlers for the bubble, such as long-press and right-click. */
  bubbleProps?: HTMLAttributes<HTMLDivElement>;
}) {
  return (
    <Frame
      align={role === 'user' ? 'end' : 'start'}
      data-receipt={id}
      data-phase={state}
      className={className}
    >
      <MessageContent>
        {author && <MessageHeader>{author}</MessageHeader>}
        <Bubble
          variant={role === 'user' ? 'owner' : 'pebble'}
          align={role === 'user' ? 'end' : 'start'}
          {...bubbleProps}
        >
          <BubbleContent style={style}>
            {role === 'user' ? children : <div data-slot="message-response">{children}</div>}
          </BubbleContent>
          {reactions && (
            <BubbleReactions align={role === 'user' ? 'end' : 'start'} aria-label="Reactions">
              {reactions}
            </BubbleReactions>
          )}
        </Bubble>
        {(metadata || actions) && (
          // On touch the row is out of sight (a long-press opens the focus view) but stays
          // in the accessibility tree and shows while it has keyboard focus.
          <MessageFooter className="min-h-8 gap-1 px-0 tabular-nums [@media(hover:none)]:not-focus-within:sr-only [@media(hover:none)]:not-focus-within:min-h-0">
            {actions}
            {metadata && <span className="ml-1 whitespace-nowrap">{metadata}</span>}
          </MessageFooter>
        )}
      </MessageContent>
    </Frame>
  );
}
