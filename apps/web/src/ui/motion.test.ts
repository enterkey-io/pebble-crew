import { describe, expect, it } from 'vitest';
import tokens from '../../../../design/tokens.json';
import { durationMs, easeOut, fade, gesture, spring } from './motion';

describe('motion tokens', () => {
  it('turns every duration token into milliseconds and seconds', () => {
    for (const [name, value] of Object.entries(tokens.motion)) {
      const ms = durationMs[name as keyof typeof durationMs];
      expect(`${ms}ms`).toBe(value);
    }
    expect(fade('hover')).toEqual({ duration: 0.12, ease: [0.22, 1, 0.36, 1] });
    expect(easeOut).toEqual([0.22, 1, 0.36, 1]);
  });

  it('builds springs and gestures from the token file', () => {
    expect(spring('snappy')).toEqual({ type: 'spring', stiffness: 520, damping: 40 });
    expect(spring('gentle')).toEqual({ type: 'spring', ...tokens.spring.gentle });
    expect(gesture['long-press-ms']).toBe(tokens.gesture['long-press-ms']);
  });
});
