import { useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { SwipeVelocity, commitsSwipe, releaseMs } from './swipe-release';
import { useTransitions } from './motion';

export function isInstalledWorkspace() {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    Reflect.get(navigator, 'standalone') === true
  );
}

/** Movement before a touch is read as a horizontal swipe or a scroll. */
const lockDistance = 10;
/** iOS can claim a physical-edge swipe before the first touchmove. */
const edgeGutter = 10;

const blockingLayer =
  '[role="dialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"]';
const textEntry = 'input,textarea,select,[contenteditable="true"],[role="slider"]';

/** True when an element under the finger can still scroll the way the finger moves. */
function scrollsHorizontally(target: EventTarget | null, root: Element, towardStart: boolean) {
  for (let node = target instanceof Element ? target : null; node && node !== root;) {
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) {
      const left = Math.abs(node.scrollLeft),
        room = node.scrollWidth - node.clientWidth;
      const rtl = style.direction === 'rtl';
      if (towardStart !== rtl ? left > 0 : left < room - 1) return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Swipe between the two retained phone pages (DESIGN.md, Swipe between pages).
 * A horizontal drag anywhere on the page moves both pages with the finger; on
 * release it settles on the page a slow drag past half or a flick points to.
 * `open` is whether the list is showing; the drag sets `--pc-swipe-open`
 * (1 = list, 0 = chat) on the container while it follows the finger.
 */
export function useSwipePages(
  container: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  open: boolean,
  onNavigate?: () => void,
) {
  const navigate = useRef(onNavigate);
  navigate.current = onNavigate;
  const { reduced } = useTransitions();
  // A committed swipe keeps following until React shows the new page.
  const pending = useRef<(() => void) | undefined>(undefined);
  // The settle outlives one page's listeners: it finishes on the new page.
  const settle = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    pending.current?.();
    pending.current = undefined;
  }, [open]);
  useEffect(() => {
    const node = container.current;
    if (!node || !enabled || !isInstalledWorkspace()) return;
    // From chat the finger moves right to reveal the list; from the list, left.
    const sign = open ? -1 : 1;
    let drag:
      | {
          x: number;
          y: number;
          accepted: boolean;
          progress: number;
          frame: number;
          velocity: SwipeVelocity;
        }
      | undefined;
    const show = (progress: number) =>
      node.style.setProperty('--pc-swipe-open', String(open ? 1 - progress : progress));
    const stopSettle = () => {
      window.clearTimeout(settle.current);
      delete node.dataset.swipeRelease;
    };
    const release = (ms: number) => {
      stopSettle();
      node.style.setProperty('--pc-swipe-release', `${ms}ms`);
      node.dataset.swipeRelease = '';
      delete node.dataset.swiping;
      settle.current = window.setTimeout(stopSettle, ms + 50);
    };
    const cancel = () => {
      if (drag) cancelAnimationFrame(drag.frame);
      if (drag?.accepted) release(releaseMs(drag.progress, false, reduced));
      drag = undefined;
    };
    const start = (event: TouchEvent) => {
      cancel();
      const touch = event.touches[0];
      if (!touch || event.touches.length !== 1) return;
      if (document.querySelector(blockingLayer)) return;
      if (event.target instanceof Element && event.target.closest(textEntry)) return;
      const bounds = node.getBoundingClientRect();
      const edge = open ? bounds.right - touch.clientX : touch.clientX - bounds.left;
      if (
        edge <= edgeGutter &&
        event.cancelable &&
        event.target instanceof Element &&
        !event.target.closest('button,a,[role="button"],[draggable="true"]')
      )
        event.preventDefault();
      drag = {
        x: touch.clientX,
        y: touch.clientY,
        accepted: false,
        progress: 0,
        frame: 0,
        velocity: new SwipeVelocity(),
      };
    };
    const move = (event: TouchEvent) => {
      if (!drag) return;
      const touch = event.touches[0];
      if (!touch || event.touches.length !== 1) return cancel();
      const x = (touch.clientX - drag.x) * sign,
        y = Math.abs(touch.clientY - drag.y);
      if (!drag.accepted) {
        if (x < -lockDistance || (y > lockDistance && y * 1.2 >= Math.abs(x))) return cancel();
        if (x < lockDistance || x < y * 1.2) return;
        if (scrollsHorizontally(event.target, node, sign > 0)) return cancel();
        stopSettle();
        drag.accepted = true;
        // The lock distance is slop: the page starts moving from there.
        drag.x += sign * lockDistance;
        node.dataset.swiping = '';
      }
      if (event.cancelable) event.preventDefault();
      const width = node.clientWidth || 1;
      drag.progress = Math.min(1, Math.max(0, ((touch.clientX - drag.x) * sign) / width));
      drag.velocity.add(performance.now(), drag.progress);
      cancelAnimationFrame(drag.frame);
      const progress = drag.progress;
      drag.frame = requestAnimationFrame(() => show(progress));
    };
    const end = () => {
      const current = drag;
      drag = undefined;
      if (!current?.accepted) return;
      cancelAnimationFrame(current.frame);
      show(current.progress);
      const commit = commitsSwipe(current.progress, current.velocity.read(performance.now()));
      const ms = releaseMs(current.progress, commit, reduced);
      if (!commit) return release(ms);
      pending.current = () => release(ms);
      navigate.current?.();
      // If the page did not change, settle back rather than stay mid-swipe.
      window.setTimeout(() => {
        if (pending.current) {
          pending.current = undefined;
          release(releaseMs(current.progress, false, reduced));
        }
      }, 300);
    };
    node.addEventListener('touchstart', start, { capture: true, passive: false });
    node.addEventListener('touchmove', move, { capture: true, passive: false });
    node.addEventListener('touchend', end, { capture: true, passive: true });
    node.addEventListener('touchcancel', cancel, { capture: true, passive: true });
    return () => {
      node.removeEventListener('touchstart', start, true);
      node.removeEventListener('touchmove', move, true);
      node.removeEventListener('touchend', end, true);
      node.removeEventListener('touchcancel', cancel, true);
      // A committed swipe is still settling into the new page; let it finish.
      if (drag) cancelAnimationFrame(drag.frame);
      if (drag?.accepted) delete node.dataset.swiping;
    };
  }, [container, enabled, open, reduced]);
}
