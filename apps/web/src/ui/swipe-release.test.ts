import { expect, test } from 'vitest';
import { SwipeVelocity, commitsSwipe, releaseMs } from './swipe-release';
import { durationMs } from './motion';

test('a slow drag commits past half the page and springs back before it', () => {
  expect(commitsSwipe(0.55, 0)).toBe(true);
  expect(commitsSwipe(0.45, 0)).toBe(false);
});

test('a flick carries the page even after a short drag, and a flick back cancels', () => {
  expect(commitsSwipe(0.12, 1.5)).toBe(true);
  expect(commitsSwipe(0.3, 1)).toBe(true);
  expect(commitsSwipe(0.02, 3)).toBe(false);
  expect(commitsSwipe(0.8, -1.2)).toBe(false);
  expect(commitsSwipe(0.4, 0.6)).toBe(true);
});

test('the settle time covers only the distance left', () => {
  expect(releaseMs(0.5, true, false)).toBe(durationMs.panel / 2);
  expect(releaseMs(0.95, true, false)).toBe(durationMs.hover);
  expect(releaseMs(0.1, false, false)).toBe(durationMs.hover);
  expect(releaseMs(0.5, true, true)).toBe(0);
});

test('velocity reads the last 100 ms of the drag', () => {
  const velocity = new SwipeVelocity();
  velocity.add(0, 0);
  velocity.add(200, 0.05);
  velocity.add(250, 0.1);
  velocity.add(300, 0.2);
  expect(velocity.read(300)).toBeCloseTo(1.5, 5);
  expect(new SwipeVelocity().read(0)).toBe(0);
});

test('a pause before lifting slows the release, and a long hold stops it', () => {
  const velocity = new SwipeVelocity();
  velocity.add(0, 0);
  velocity.add(50, 0.2);
  velocity.add(100, 0.4);
  expect(velocity.read(100)).toBeCloseTo(4, 5);
  expect(velocity.read(150)).toBeCloseTo(2, 5);
  expect(velocity.read(220)).toBe(0);
  expect(commitsSwipe(0.4, velocity.read(400))).toBe(false);
});
