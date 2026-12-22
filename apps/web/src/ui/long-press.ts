import { useEffect, useRef, type PointerEvent } from 'react';
import { LIFT_SLOP } from './hold-drag';
import { gesture } from './motion';
import { claimTouch } from './touch-claim';

/** One touch or pen press that may become a long-press. */
export type Press = {
  target: HTMLElement;
  pointerId: number;
  x: number;
  y: number;
  timer: number;
  /** The long-press fired. */
  opened: boolean;
  /** The finger moved after the long-press fired. */
  moved?: boolean;
  /** Cleanup registered by the owner when the press fired. */
  disarm?: () => void;
  /** Gives the claimed touch back to the browser. */
  unclaim?: () => void;
};

/**
 * Shared touch long-press: a stationary touch or pen press held for
 * `gesture.long-press-ms` fires `onLongPress`. Movement before that scrolls
 * and cancels; movement after it is reported on the press so an owner can
 * hand the gesture to a drag. A fired press claims the touch (touch-claim.ts),
 * so it never selects text, scrolls or clicks on release.
 * The pressed element carries `data-stationary-press` until it moves, and
 * `data-pressing` while the hold is still building, for press feedback.
 */
export function useLongPress({
  enabled,
  onLongPress,
}: {
  enabled: boolean;
  onLongPress: (press: Press) => void;
}) {
  const press = useRef<Press | undefined>(undefined);
  const fire = useRef(onLongPress);
  fire.current = onLongPress;
  useEffect(
    () => () => {
      window.clearTimeout(press.current?.timer);
      press.current?.disarm?.();
      press.current?.unclaim?.();
    },
    [],
  );
  const release = () => {
    window.clearTimeout(press.current?.timer);
    press.current?.target.removeAttribute('data-pressing');
  };
  const reset = () => {
    release();
    press.current?.disarm?.();
    press.current?.unclaim?.();
    press.current?.target.removeAttribute('data-stationary-press');
    press.current = undefined;
  };
  /** Fire now, for example when the platform starts a native drag from a still touch. */
  const trigger = () => {
    const current = press.current;
    if (!current || current.opened || !current.target.isConnected) return;
    current.opened = true;
    release();
    fire.current(current);
    // Claimed after the owner armed its drag, so a drag sees the release first and can drop.
    current.unclaim = claimTouch(current.target, () => {
      if (press.current === current) reset();
    });
  };
  const handlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      reset();
      if (
        !enabled ||
        !event.isPrimary ||
        (event.pointerType !== 'touch' && event.pointerType !== 'pen') ||
        event.button !== 0
      )
        return;
      const target = event.currentTarget;
      target.setAttribute('data-stationary-press', '');
      target.setAttribute('data-pressing', '');
      press.current = {
        target,
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        timer: window.setTimeout(trigger, gesture['long-press-ms']),
        opened: false,
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const current = press.current;
      if (current?.pointerId !== event.pointerId) return;
      if (Math.hypot(event.clientX - current.x, event.clientY - current.y) <= LIFT_SLOP) return;
      // Before the long-press, movement scrolls; after it, movement drags.
      if (current.opened) {
        current.moved = true;
        current.target.removeAttribute('data-stationary-press');
      } else reset();
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClickCapture(event: { preventDefault(): void; stopPropagation(): void }) {
      if (!press.current?.opened) return;
      event.preventDefault();
      event.stopPropagation();
      reset();
    },
  };
  return { press, handlers, trigger, release, reset };
}
