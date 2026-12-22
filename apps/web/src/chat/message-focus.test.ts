import { describe, expect, it } from 'vitest';
import { FOCUS_GAP, FOCUS_PAD, focusLayout, restingBox } from './message-focus';

const viewport = { width: 390, height: 800 };
const sizes = { strip: 56, menu: 140 };

describe('restingBox', () => {
  const size = { width: 200, height: 100 };
  it('takes the press scale back out, holding the side the bubble shrinks toward', () => {
    const pressed = { top: 305, left: 16, width: 180, height: 90 };
    expect(restingBox(pressed, size, 'start')).toEqual({ top: 300, left: 16, ...size });
    expect(restingBox({ ...pressed, left: 194 }, size, 'end')).toEqual({
      top: 300,
      left: 174,
      ...size,
    });
  });
});

describe('focusLayout', () => {
  it('keeps a bubble in place when the strip and menu fit', () => {
    const layout = focusLayout(
      { top: 300, left: 16, width: 280, height: 80 },
      viewport,
      sizes,
      'start',
    );
    expect(layout.copy.top).toBe(300);
    expect(layout.shift).toBe(0);
    expect(layout.strip).toEqual({ top: 300 - FOCUS_GAP - 56, side: 'left', inset: 16 });
    expect(layout.menu.top).toBe(300 + 80 + FOCUS_GAP);
  });

  it('slides a bubble near the top down so the strip stays on screen', () => {
    const layout = focusLayout(
      { top: 10, left: 16, width: 280, height: 80 },
      viewport,
      sizes,
      'start',
    );
    expect(layout.strip.top).toBe(FOCUS_PAD);
    expect(layout.shift).toBeLessThan(0);
  });

  it('slides a bubble near the bottom up so the menu stays on screen', () => {
    const layout = focusLayout(
      { top: 700, left: 16, width: 280, height: 80 },
      viewport,
      sizes,
      'start',
    );
    expect(layout.menu.top + sizes.menu).toBe(viewport.height - FOCUS_PAD);
  });

  it('clips a bubble taller than the room left and lines owner bubbles up on the right', () => {
    const layout = focusLayout(
      { top: 0, left: 100, width: 274, height: 2000 },
      viewport,
      sizes,
      'end',
    );
    expect(layout.copy.height).toBe(800 - 2 * FOCUS_PAD - 2 * FOCUS_GAP - 56 - 140);
    expect(layout.menu.top + sizes.menu).toBeLessThanOrEqual(viewport.height - FOCUS_PAD);
    expect(layout.menu).toMatchObject({ side: 'right', inset: 16 });
  });
});
