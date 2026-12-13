import { createContext, useContext } from 'react';

/**
 * Touch hold-then-drag. Phones never start a native HTML drag from a moving
 * finger (that scrolls), and a stationary hold belongs to the options menu.
 * So, as on iOS, a hold lifts the item and shows its menu; moving the same
 * finger afterwards closes the menu and drags the lifted item.
 *
 * `ContextActions` arms a lifted press. A surface that supports reordering
 * provides `HoldDrag` and decides which pressed elements can move.
 */
export type Point = { x: number; y: number };
export type DragHandlers = {
  move: (point: Point) => void;
  drop: () => void;
  cancel: () => void;
};
export type HoldDrag = {
  /** Handlers for a drag from this pressed element, or undefined when it cannot move. */
  begin: (source: HTMLElement) => DragHandlers | undefined;
};
export const HoldDragContext = createContext<HoldDrag | undefined>(undefined);
export const useHoldDrag = () => useContext(HoldDragContext);

/** Finger travel after the lift that turns the hold into a drag. */
export const LIFT_SLOP = 10;
const EDGE = 56;
const MAX_SCROLL = 14;

/**
 * Watch a lifted press. Scrolling is suppressed while the finger stays down;
 * once it moves past the slop, `onDragStart` runs and the drag follows the
 * finger until release. Returns a disposer for a press that ends otherwise.
 */
export function armHoldDrag(
  holdDrag: HoldDrag,
  source: HTMLElement,
  start: Point,
  onDragStart: () => void,
): () => void {
  const document = source.ownerDocument;
  let session: TouchDragSession | undefined;
  const options = { passive: false, capture: true } as const;
  const move = (event: TouchEvent) => {
    if (event.touches.length !== 1) return finish(false);
    const touch = event.touches[0]!;
    if (event.cancelable) event.preventDefault();
    const point = { x: touch.clientX, y: touch.clientY };
    if (!session) {
      if (Math.hypot(point.x - start.x, point.y - start.y) <= LIFT_SLOP) return;
      const handlers = source.isConnected ? holdDrag.begin(source) : undefined;
      if (!handlers) return dispose();
      onDragStart();
      session = new TouchDragSession(source, start, handlers);
    }
    session.move(point);
  };
  const end = (event: TouchEvent) => finish(event.type === 'touchend');
  function finish(dropped: boolean) {
    const active = session;
    dispose();
    active?.end(dropped);
  }
  function dispose() {
    document.removeEventListener('touchmove', move, options);
    document.removeEventListener('touchend', end, options);
    document.removeEventListener('touchcancel', end, options);
  }
  document.addEventListener('touchmove', move, options);
  document.addEventListener('touchend', end, options);
  document.addEventListener('touchcancel', end, options);
  return () => finish(false);
}

/** Moves a lifted copy with the finger and scrolls the list near its edges. */
class TouchDragSession {
  private readonly ghost: HTMLElement;
  private readonly scroller: HTMLElement;
  private readonly origin: DOMRect;
  private point: Point;
  private frame = 0;
  constructor(
    source: HTMLElement,
    private readonly start: Point,
    private readonly handlers: DragHandlers,
  ) {
    this.point = start;
    this.origin = source.getBoundingClientRect();
    this.scroller = scrollParent(source);
    this.ghost = source.cloneNode(true) as HTMLElement;
    this.ghost.className = `${this.ghost.className} pc-drag-ghost`;
    this.ghost.setAttribute('aria-hidden', 'true');
    this.ghost.inert = true;
    Object.assign(this.ghost.style, {
      left: `${this.origin.left}px`,
      top: `${this.origin.top}px`,
      width: `${this.origin.width}px`,
      height: `${this.origin.height}px`,
    });
    source.ownerDocument.body.append(this.ghost);
  }
  move(point: Point) {
    this.point = point;
    this.ghost.style.transform = `translate3d(0, ${point.y - this.start.y}px, 0)`;
    this.handlers.move(point);
    if (!this.frame) this.frame = requestAnimationFrame(this.scroll);
  }
  end(dropped: boolean) {
    cancelAnimationFrame(this.frame);
    this.ghost.remove();
    if (dropped) this.handlers.drop();
    else this.handlers.cancel();
  }
  private readonly scroll = () => {
    this.frame = 0;
    const bounds =
      this.scroller === this.scroller.ownerDocument.scrollingElement
        ? { top: 0, bottom: window.innerHeight }
        : this.scroller.getBoundingClientRect();
    const top = this.point.y - bounds.top,
      bottom = bounds.bottom - this.point.y;
    const step =
      top < EDGE
        ? -MAX_SCROLL * (1 - Math.max(top, 0) / EDGE)
        : bottom < EDGE
          ? MAX_SCROLL * (1 - Math.max(bottom, 0) / EDGE)
          : 0;
    if (!step) return;
    const before = this.scroller.scrollTop;
    this.scroller.scrollTop += step;
    if (this.scroller.scrollTop === before) return;
    this.handlers.move(this.point);
    this.frame = requestAnimationFrame(this.scroll);
  };
}

function scrollParent(node: HTMLElement): HTMLElement {
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if (/(auto|scroll)/.test(overflowY) && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return (node.ownerDocument.scrollingElement as HTMLElement | null) ?? node.ownerDocument.body;
}
