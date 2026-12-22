/**
 * Owns a touch from the moment a hold fires until the finger lifts. The finger
 * is still down, usually over a surface that just opened under it, so without
 * this the browser goes on to select text there, scroll, swipe pages, or turn
 * the release into a click that closes the surface again.
 *
 * `onEnd` runs once when the finger lifts or the system takes the touch.
 * Returns a disposer for a press that ends otherwise.
 */
export function claimTouch(target: HTMLElement, onEnd: () => void): () => void {
  const document = target.ownerDocument;
  const options = { passive: false, capture: true } as const;
  const selection = document.getSelection();
  if (selection && !selection.isCollapsed) selection.removeAllRanges();

  const block = (event: Event) => {
    if (event.cancelable) event.preventDefault();
  };
  const move = (event: TouchEvent) => {
    block(event);
    event.stopPropagation();
  };
  const finish = () => {
    dispose();
    onEnd();
  };
  const end = (event: TouchEvent) => {
    block(event);
    finish();
  };
  // A lone new touch means the claimed one ended unseen; the new one is not ours.
  const start = (event: TouchEvent) => {
    if (event.touches.length === 1) finish();
  };
  // A pressed element that re-rendered away no longer reaches the document, so
  // the end of the touch is also heard on the element itself.
  const ends = [document, target];
  function dispose() {
    document.removeEventListener('touchstart', start, true);
    document.removeEventListener('selectstart', block, options);
    document.removeEventListener('touchmove', move, options);
    for (const node of ends) {
      node.removeEventListener('touchend', end as EventListener, options);
      node.removeEventListener('touchcancel', end as EventListener, options);
    }
  }
  document.addEventListener('touchstart', start, { passive: true, capture: true });
  document.addEventListener('selectstart', block, options);
  document.addEventListener('touchmove', move, options);
  for (const node of ends) {
    node.addEventListener('touchend', end as EventListener, options);
    node.addEventListener('touchcancel', end as EventListener, options);
  }
  return dispose;
}
