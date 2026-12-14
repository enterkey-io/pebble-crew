import { durationMs, gesture } from './motion';

/**
 * Where a page swipe settles when the finger lifts (DESIGN.md, Swipe between
 * pages). Progress and velocity are fractions of the page width, measured
 * toward the other page: 0 is where the swipe started, 1 is the other page.
 */

/** How far ahead a flick carries the page, in seconds of its release speed. */
const projection = 0.18;
/** A flick this fast (page widths per second) always commits once it has moved. */
const flick = 0.9;
/** Less movement than this is a tap or a jitter, never a page change. */
const minimum = 0.04;

export function commitsSwipe(progress: number, velocity: number) {
  if (progress < minimum) return false;
  if (velocity >= flick) return true;
  if (velocity <= -flick) return false;
  return progress + velocity * projection >= gesture['swipe-commit-fraction'];
}

/** The settle time covers only the distance left, so a long drag lands quickly. */
export function releaseMs(progress: number, commit: boolean, reduced: boolean) {
  if (reduced) return 0;
  const remaining = commit ? 1 - progress : progress;
  return Math.round(Math.max(durationMs.hover, durationMs.panel * remaining));
}

/** Release speed from the last moments of the drag, in page widths per second. */
export class SwipeVelocity {
  private samples: { time: number; progress: number }[] = [];
  add(time: number, progress: number) {
    this.samples.push({ time, progress });
    while (this.samples.length > 2 && time - this.samples[0]!.time > 100) this.samples.shift();
  }
  read() {
    const first = this.samples[0],
      last = this.samples.at(-1);
    if (!first || !last || last.time - first.time < 8) return 0;
    return ((last.progress - first.progress) / (last.time - first.time)) * 1000;
  }
}
