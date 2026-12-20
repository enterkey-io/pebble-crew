import type { ReactNode } from 'react';

/**
 * The one layer for everything that opens from the composer: slash commands, mentions
 * and the model picker. It floats above the composer at the composer's width, over the
 * conversation, so opening or filtering it never moves the messages.
 */
export function ComposerOverlay({ children }: { children: ReactNode }) {
  return <div className="pc-composer-overlay">{children}</div>;
}
