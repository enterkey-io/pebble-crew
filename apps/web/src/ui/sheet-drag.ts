import { useEffect } from 'react';
import { SwipeVelocity, commitsSwipe, releaseMs } from './swipe-release';
import { useTransitions } from './motion';

/**
 * Drag a phone sheet down by its grabber to dismiss it (DESIGN.md, Motion:
 * "Sheets drag down to dismiss, with velocity"). The sheet follows the finger;
 * on release it closes past half its height or on a flick, through Escape so
 * the dialog's own guards (such as unsaved changes) still apply, and springs
 * back otherwise.
 */
export function useSheetDrag(node: HTMLElement | null, grabber: string) {
  const { reduced } = useTransitions();
  useEffect(() => {
    if (!node) return;
    let drag: { id: number; y: number; progress: number; velocity: SwipeVelocity } | undefined;
    let settle: number | undefined;
    const place = (offset: number, ms = 0) => {
      node.style.transition = ms ? `transform ${ms}ms var(--ease-out)` : 'none';
      node.style.transform = offset ? `translateY(${offset}px)` : '';
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      if (!(event.target instanceof Element) || !event.target.closest(grabber)) return;
      window.clearTimeout(settle);
      node.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, y: event.clientY, progress: 0, velocity: new SwipeVelocity() };
    };
    const move = (event: PointerEvent) => {
      if (drag?.id !== event.pointerId) return;
      const offset = Math.max(0, event.clientY - drag.y);
      drag.progress = Math.min(1, offset / (node.offsetHeight || 1));
      drag.velocity.add(performance.now(), drag.progress);
      place(offset);
    };
    const up = (event: PointerEvent) => {
      const current = drag;
      if (current?.id !== event.pointerId) return;
      drag = undefined;
      // An interrupted drag (the system took the touch) never dismisses.
      const close =
        event.type === 'pointerup' &&
        commitsSwipe(current.progress, current.velocity.read(performance.now()));
      if (close)
        // Radix closes the top layer on Escape and runs its guards first.
        node.ownerDocument.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
      // Spring back; if the dialog closed, its exit animation takes over.
      const ms = releaseMs(current.progress, false, reduced);
      place(0, ms);
      settle = window.setTimeout(() => (node.style.transition = ''), ms);
    };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    return () => {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      window.clearTimeout(settle);
    };
  }, [node, grabber, reduced]);
}
