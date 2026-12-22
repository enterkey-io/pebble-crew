import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Reply } from 'lucide-react';
import type { MenuItem } from '../ui/primitives';
import { useLongPress } from '../ui/long-press';
import { gesture, useTransitions } from '../ui/motion';
import { FOCUS_PAD, focusLayout, restingBox, selectionInside } from './message-focus';
import { reactionChoices } from './reactions';
import type { MessageReaction } from './reactions';
import type { ReactionAction } from './MessageReactions';

const STRIP_HEIGHT = 56;
const MENU_ROW = 44;
const MENU_PADDING = 12;

export type MessageFocusActions = {
  id: string | undefined;
  align: 'start' | 'end';
  reactions: MessageReaction[];
  onReact: ReactionAction | undefined;
  onReply: (() => void) | undefined;
  items: MenuItem[];
};

/**
 * Opens a message's focus view: a touch long-press or a right-click on the
 * bubble. A right-click on selected text keeps the browser's menu.
 */
export function useMessageFocus(enabled: boolean) {
  const [source, setSource] = useState<HTMLElement>();
  const open = useCallback((target: HTMLElement) => {
    setSource(target.closest<HTMLElement>('[data-slot="bubble"]') ?? target);
  }, []);
  const { handlers } = useLongPress({ enabled, onLongPress: (press) => open(press.target) });
  const bubbleProps = enabled
    ? {
        ...handlers,
        // The lifted copy stands in for the bubble, so the bubble leaves its place.
        'data-lifted': source ? '' : undefined,
        onContextMenu(event: MouseEvent<HTMLElement>) {
          if (selectionInside(event.currentTarget)) return;
          event.preventDefault();
          open(event.currentTarget);
        },
      }
    : {};
  const close = useCallback(() => setSource(undefined), []);
  return { source, bubbleProps, close };
}

/**
 * Message actions on touch and right-click (DESIGN.md, Message actions): the
 * bubble lifts, the rest dims and blurs, a reaction strip sits above and the
 * menu below. The lifted bubble is a snapshot of the real one, so nothing in
 * it reloads or runs twice.
 */
export function MessageFocus({
  source,
  actions,
  onClose,
}: {
  source: HTMLElement;
  actions: MessageFocusActions;
  onClose: () => void;
}) {
  const motionTokens = useTransitions();
  const copy = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<Element | null>(document.activeElement);
  const items: MenuItem[] = [
    ...(actions.onReply ? [{ label: 'Reply', icon: Reply, action: actions.onReply }] : []),
    ...actions.items,
  ];
  const reactable = !!actions.onReact && !!actions.id;
  const rect = restingBox(
    source.getBoundingClientRect(),
    { width: source.offsetWidth, height: source.offsetHeight },
    actions.align,
  );
  const layout = focusLayout(
    rect,
    { width: window.innerWidth, height: window.innerHeight },
    {
      strip: reactable ? STRIP_HEIGHT : 0,
      menu: items.length * MENU_ROW + MENU_PADDING,
    },
    actions.align,
  );
  const own = actions.reactions.find((r) => r.author === 'user')?.emoji;

  useLayoutEffect(() => {
    const snapshot = source.cloneNode(true) as HTMLElement;
    for (const state of ['data-stationary-press', 'data-pressing', 'data-lifted'])
      snapshot.removeAttribute(state);
    // Same size as the original, so its text wraps the same way.
    snapshot.style.width = `${rect.width}px`;
    snapshot.style.maxWidth = 'none';
    copy.current?.replaceChildren(snapshot);
    // The snapshot is a picture of the bubble, not a second message.
  }, [source, rect.width]);
  useEffect(() => {
    // Focus the view itself, so no choice looks preselected; arrows then move through the choices.
    dialog.current?.focus({ preventScroll: true });
    const close = () => onClose();
    window.addEventListener('resize', close);
    const restore = returnFocus.current;
    return () => {
      window.removeEventListener('resize', close);
      // Back to where focus was, except a text field: refocusing it would pop the phone keyboard.
      if (restore instanceof HTMLElement && !restore.matches('textarea, input, [contenteditable]'))
        restore.focus({ preventScroll: true });
    };
  }, [onClose]);

  const choose = (action: () => void) => {
    onClose();
    action();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    // Arrows and Tab both move through the choices and wrap, so focus never
    // leaves the view for the dimmed app behind it.
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'];
    if (!keys.includes(event.key)) return;
    const all = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'),
    ];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const back =
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowUp' ||
      (event.key === 'Tab' && event.shiftKey);
    const step = back ? -1 : 1;
    if (at < 0 && back) {
      all.at(-1)?.focus({ preventScroll: true });
      event.preventDefault();
      return;
    }
    all[(at + step + all.length) % all.length]?.focus({ preventScroll: true });
    event.preventDefault();
  };
  const sideStyle = (side: 'left' | 'right', inset: number) =>
    side === 'left' ? { left: inset } : { right: inset };
  const origin = actions.align === 'end' ? 'right' : 'left';
  // Things arrive with a pop; opacity only fades, so it never lags behind the movement.
  const pop = { ...motionTokens.spring('pop'), opacity: motionTokens.fade('hover') };

  return createPortal(
    <div
      className="pc-lift"
      role="dialog"
      aria-modal="true"
      aria-label="Message actions"
      ref={dialog}
      tabIndex={-1}
      data-state="open"
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      <motion.div
        className="pc-lift-backdrop"
        data-testid="message-focus-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={motionTokens.fade('hover')}
        onClick={onClose}
      />
      <motion.div
        ref={copy}
        className="pc-lift-copy"
        data-clipped={layout.copy.height < rect.height || undefined}
        aria-hidden="true"
        inert
        style={{ ...layout.copy, transformOrigin: origin }}
        initial={{ y: layout.shift, scale: gesture['press-scale'] }}
        animate={{ y: 0, scale: gesture['lift-scale'] }}
        transition={pop}
      />
      {reactable && (
        <motion.div
          role="menu"
          aria-label="React to message"
          aria-orientation="horizontal"
          className="pc-lift-strip"
          style={{
            top: layout.strip.top,
            maxWidth: window.innerWidth - layout.strip.inset - FOCUS_PAD,
            ...sideStyle(layout.strip.side, layout.strip.inset),
            transformOrigin: `bottom ${origin}`,
          }}
          initial={{ opacity: 0, scale: gesture['pop-scale'] }}
          animate={{ opacity: 1, scale: 1 }}
          transition={pop}
        >
          {reactionChoices.map(({ emoji, label }) => (
            <button
              key={emoji}
              type="button"
              role="menuitem"
              aria-label={`React with ${label.toLowerCase()}`}
              data-selected={own === emoji}
              onClick={() =>
                choose(() => void actions.onReact!(actions.id!, own === emoji ? null : emoji))
              }
            >
              <span aria-hidden="true">{emoji}</span>
            </button>
          ))}
        </motion.div>
      )}
      <motion.div
        role="menu"
        aria-label="Message options"
        className="pc-lift-menu"
        style={{
          top: layout.menu.top,
          ...sideStyle(layout.menu.side, layout.menu.inset),
          transformOrigin: `top ${origin}`,
        }}
        initial={{ opacity: 0, scale: gesture['pop-scale'] }}
        animate={{ opacity: 1, scale: 1 }}
        transition={pop}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            data-separator={item.separatorBefore || undefined}
            onClick={() => choose(item.action)}
          >
            {item.icon && <item.icon aria-hidden="true" />}
            {item.label}
          </button>
        ))}
      </motion.div>
    </div>,
    source.closest('main') ?? document.body,
  );
}
