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

/** Only the last moments of a drag count toward its release speed. */
const sampleMs = 100;

/**
 * Release speed from the last moments of the drag, in page widths per second.
 * Read it at the release time: a finger that stopped before lifting held its
 * position until then, so a fast drag followed by a pause springs back.
 */
export class SwipeVelocity {
  private samples: { time: number; progress: number }[] = [];
  add(time: number, progress: number) {
    this.samples.push({ time, progress });
    while (this.samples.length > 2 && time - this.samples[0]!.time > sampleMs) this.samples.shift();
  }
  read(now: number) {
    const last = this.samples.at(-1);
    if (!last) return 0;
    const recent = this.samples.filter((sample) => now - sample.time <= sampleMs);
    const first = recent[0] ?? last;
    const span = Math.max(now, last.time) - first.time;
    if (span < 8) return 0;
    return ((last.progress - first.progress) / span) * 1000;
  }
}
