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
  const swallow = (event: Event) => {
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
  // Some pens send no touch events, so their release is heard as the click it makes.
  // A keyboard click (detail 0) is a real choice in the open surface.
  const click = (event: MouseEvent) => {
    if (event.detail > 0) swallow(event);
    finish();
  };
  // A new primary press means the claimed one ended unseen; the new one is not ours.
  const press = (event: PointerEvent) => {
    if (event.isPrimary) finish();
  };
  // A pressed element that re-rendered away no longer reaches the document, so
  // the end of the touch is also heard on the element itself.
  const ends = [document, target];
  function dispose() {
    document.removeEventListener('pointerdown', press, options);
    document.removeEventListener('click', click, options);
    document.removeEventListener('selectstart', block, options);
    document.removeEventListener('touchmove', swallow, options);
    for (const node of ends) {
      node.removeEventListener('touchend', end as EventListener, options);
      node.removeEventListener('touchcancel', end as EventListener, options);
    }
  }
  document.addEventListener('pointerdown', press, options);
  document.addEventListener('click', click, options);
  document.addEventListener('selectstart', block, options);
  document.addEventListener('touchmove', swallow, options);
  for (const node of ends) {
    node.addEventListener('touchend', end as EventListener, options);
    node.addEventListener('touchcancel', end as EventListener, options);
  }
  return dispose;
}
