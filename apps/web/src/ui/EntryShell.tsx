import type { ReactNode } from 'react';
import { Swoosh } from './Swoosh';

/**
 * The full-screen pages before the app (DESIGN.md, Loading screen and sign-in):
 * the page background with the swoosh behind the content.
 */
export function EntryShell({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <main className={`owner-entry pc-entry ${className ?? ''}`}>
      <Swoosh placement="backdrop" />
      {children}
    </main>
  );
}
