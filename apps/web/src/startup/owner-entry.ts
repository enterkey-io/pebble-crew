import { ownerRequest } from '../owner-request';
import { sessionPhoto } from '../OwnerPhoto';
import type { SessionTicket } from '../connection/session';
import { startupTimeline } from './timing';

export type OwnerEntry =
  | { mode: 'preview' | 'setup' | 'unavailable' | 'login'; image: null }
  | { mode: 'ready'; image: string | null };

/** The app chunk is the largest download. Start it at boot, beside the sign-in checks. */
export function loadApp() {
  return import('../App').then((module) => {
    startupTimeline.mark('app');
    return module;
  });
}

async function status(): Promise<'preview' | 'setup' | 'signed-in-or-out'> {
  const response = await fetch('/api/instance/status', {
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
  });
  if (response.status === 404) return 'preview';
  if (!response.ok) throw new Error('Instance status unavailable');
  const value = (await response.json()) as { setupRequired: boolean };
  return value.setupRequired ? 'setup' : 'signed-in-or-out';
}

/**
 * Asks the owner service which screen to show. Instance status and the session are
 * independent reads, so both requests leave together; status still decides first.
 */
export async function probeOwnerEntry(): Promise<OwnerEntry> {
  const session = ownerRequest('/api/auth/get-session').finally(() =>
    startupTimeline.mark('session'),
  );
  session.catch(() => undefined); // Only read when status says sign-in applies.
  try {
    const instance = await status();
    startupTimeline.mark('status');
    if (instance !== 'signed-in-or-out') return { mode: instance, image: null };
    const value: unknown = await session;
    return value ? { mode: 'ready', image: sessionPhoto(value) } : { mode: 'login', image: null };
  } catch {
    return { mode: 'unavailable', image: null };
  }
}

/**
 * The first bridge ticket for a signed-in owner, requested while the app chunk loads.
 * It is handed out once; every later ticket (renewal, reconnect) is a fresh request.
 */
export class FirstTicket {
  #pending: Promise<SessionTicket> | undefined;

  constructor(request: () => Promise<SessionTicket>) {
    this.#pending = request().finally(() => startupTimeline.mark('ticket'));
    this.#pending.catch(() => undefined); // The consumer sees the failure, not the console.
  }

  take(): Promise<SessionTicket> | undefined {
    const pending = this.#pending;
    this.#pending = undefined;
    return pending;
  }
}
