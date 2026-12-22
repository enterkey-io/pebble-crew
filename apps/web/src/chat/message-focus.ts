/** Where the lifted bubble, the reaction strip and the menu go (DESIGN.md, Message actions). */
export type FocusLayout = {
  /** The lifted copy: the bubble's own left and width, a top that keeps everything on screen. */
  copy: { top: number; left: number; width: number; height: number };
  /** How far the copy moves from where the bubble sits, so it can start there. */
  shift: number;
  strip: { top: number; side: 'left' | 'right'; inset: number };
  menu: { top: number; side: 'left' | 'right'; inset: number };
};

type Box = { top: number; left: number; width: number; height: number };

/**
 * The bubble's box at rest. It is measured mid-press, while the press feedback
 * still scales it toward its own side, so the scale is taken back out.
 */
export function restingBox(
  scaled: Box,
  size: { width: number; height: number },
  align: 'start' | 'end',
): Box {
  return {
    top: scaled.top + (scaled.height - size.height) / 2,
    left: align === 'end' ? scaled.left + scaled.width - size.width : scaled.left,
    ...size,
  };
}

export const FOCUS_PAD = 12;
export const FOCUS_GAP = 8;

/**
 * Keeps the bubble where it is when the strip above and the menu below fit;
 * otherwise slides it just enough, and clips a bubble taller than the room left.
 * The strip and menu line up with the bubble's side: owner bubbles on the right.
 */
export function focusLayout(
  bubble: Box,
  viewport: { width: number; height: number },
  sizes: { strip: number; menu: number },
  align: 'start' | 'end',
): FocusLayout {
  const room = viewport.height - 2 * FOCUS_PAD - 2 * FOCUS_GAP - sizes.strip - sizes.menu;
  const height = Math.max(0, Math.min(bubble.height, room));
  const min = FOCUS_PAD + sizes.strip + FOCUS_GAP;
  const max = viewport.height - FOCUS_PAD - sizes.menu - FOCUS_GAP - height;
  const top = Math.min(Math.max(bubble.top, min), Math.max(min, max));
  const side = align === 'end' ? 'right' : 'left';
  const inset = Math.max(
    FOCUS_PAD,
    side === 'left' ? bubble.left : viewport.width - bubble.left - bubble.width,
  );
  return {
    copy: { top, left: bubble.left, width: bubble.width, height },
    shift: bubble.top - top,
    strip: { top: top - FOCUS_GAP - sizes.strip, side, inset },
    menu: { top: top + height + FOCUS_GAP, side, inset },
  };
}

/** A right-click on selected text keeps the browser's own menu, so Copy of a part still works. */
export function selectionInside(node: Node) {
  const selection = window.getSelection();
  return (
    !!selection &&
    !selection.isCollapsed &&
    !!selection.anchorNode &&
    node.contains(selection.anchorNode)
  );
}
