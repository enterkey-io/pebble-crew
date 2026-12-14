import { useEffect, useMemo, useState } from 'react';
import tokens from '../../../../design/tokens.json';

// Motion values come only from design/tokens.json (see DESIGN.md, Motion).
// check:ui rejects literal durations, easings and spring constants elsewhere.
const milliseconds = (value: string) => {
  const match = /^(\d+(?:\.\d+)?)ms$/.exec(value);
  if (!match) throw new Error(`Motion token ${value} must be in ms`);
  return Number(match[1]);
};
const cubic = (value: string) => {
  const match = /^cubic-bezier\(([^)]+)\)$/.exec(value);
  const points = match?.[1]!.split(',').map(Number);
  if (points?.length !== 4 || points.some(Number.isNaN)) throw new Error(`Bad easing ${value}`);
  return points as [number, number, number, number];
};

export type DurationName = keyof typeof tokens.motion;
export type SpringName = keyof typeof tokens.spring;

/** Durations in milliseconds, for APIs that take ms. */
export const durationMs = Object.fromEntries(
  Object.entries(tokens.motion).map(([name, value]) => [name, milliseconds(value)]),
) as Record<DurationName, number>;
export const easeOut = cubic(tokens.ease.out);
export const gesture = tokens.gesture;

/** A fade or recolor over a duration token, in motion's units. */
export function fade(name: DurationName) {
  return { duration: durationMs[name] / 1000, ease: easeOut };
}
/** A spring for anything that moves. */
export function spring(name: SpringName) {
  return { type: 'spring' as const, ...tokens.spring[name] };
}
const instant = { duration: 0 };

/**
 * Transitions that honor Reduce Motion: movement becomes instant, fades stay
 * short. Use for every motion component instead of literal timings.
 */
export function useTransitions() {
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  return useMemo(
    () => ({
      reduced,
      spring: (name: SpringName) => (reduced ? instant : spring(name)),
      fade: (name: DurationName) => (reduced ? instant : fade(name)),
      ms: (name: DurationName) => (reduced ? 0 : durationMs[name]),
    }),
    [reduced],
  );
}
/** The phone layout's breakpoint (DESIGN.md, Layouts): below md, one page at a time. */
export const PHONE_QUERY = '(max-width: 767px)';

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}
/** Explicit user scrolling only. History restoration deliberately does not use this. */
export function scrollToLatest(
  node: HTMLElement,
  onDone: () => void,
  onCancel: () => void = () => {},
) {
  // Rows render lazily (content-visibility) with placeholder heights, and phone
  // momentum can still be moving the pane. Both move the bottom after the first
  // pass, so keep holding the bottom until its position stops changing.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = node.scrollTop,
    began = performance.now();
  let frame = 0,
    stopped = false,
    stable = 0,
    settling = 0,
    lastHeight = -1;
  const bottom = () => node.scrollHeight - node.clientHeight;
  const cancel = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    cleanup();
    onCancel();
  };
  const cleanup = () => {
    node.removeEventListener('wheel', cancel);
    node.removeEventListener('touchstart', cancel);
    node.removeEventListener('keydown', cancel);
  };
  node.addEventListener('wheel', cancel, { passive: true });
  node.addEventListener('touchstart', cancel, { passive: true });
  node.addEventListener('keydown', cancel);
  const settle = () => {
    if (stopped) return;
    node.scrollTop = bottom();
    const height = node.scrollHeight;
    const atBottom = bottom() - node.scrollTop <= 1;
    stable = height === lastHeight && atBottom ? stable + 1 : 0;
    lastHeight = height;
    if (stable >= 4 || ++settling > 90) {
      cleanup();
      onDone();
    } else frame = requestAnimationFrame(settle);
  };
  const step = (now: number) => {
    if (stopped) return;
    const t = reduced ? 1 : Math.min(1, (now - began) / durationMs.panel);
    node.scrollTop = start + (bottom() - start) * (1 - Math.pow(1 - t, 3));
    frame = requestAnimationFrame(t < 1 ? step : settle);
  };
  if (reduced) {
    node.scrollTop = bottom();
    frame = requestAnimationFrame(settle);
  } else frame = requestAnimationFrame(step);
  return cancel;
}
