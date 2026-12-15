import type { ReactNode } from 'react';

/** How a list draws a pebble's face. */
export type FaceOptions = {
  large?: boolean;
  animated?: boolean;
  /** False where the row shows unread at its end instead (the phone home list). */
  unreadBadge?: boolean;
};
export type Face = (id: string, options?: FaceOptions) => ReactNode;
