import { ownerRequest } from '../owner-request';
import { sessionName, sessionPhoto } from '../OwnerPhoto';
import type { SessionTicket } from '../connection/session';
import { startupTimeline } from './timing';

export type OwnerEntry =
  | { mode: 'preview' | 'setup' | 'unavailable' | 'login'; image: null; name: null }
  | { mode: 'ready'; image: string | null; name: string | null };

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
    if (instance !== 'signed-in-or-out') return { mode: instance, image: null, name: null };
    const value: unknown = await session;
    return value
      ? { mode: 'ready', image: sessionPhoto(value), name: sessionName(value) }
      : { mode: 'login', image: null, name: null };
  } catch {
    return { mode: 'unavailable', image: null, name: null };
  }
}

/** A prefetched ticket older than this is dropped for a fresh request. */
const FIRST_TICKET_MAX_AGE_MS = 30_000;

/**
 * The first bridge ticket for a signed-in owner, requested while the app chunk loads.
 * It is handed out once, with its lifetime reduced by the time it waited; every later
 * ticket (renewal, reconnect) is a fresh request.
 */
export class FirstTicket {
  #pending: Promise<SessionTicket> | undefined;
  #receivedAt: number | undefined;

  constructor(
    request: () => Promise<SessionTicket>,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.#pending = request().then((ticket) => {
      this.#receivedAt = this.now();
      return ticket;
    });
    this.#pending.finally(() => startupTimeline.mark('ticket')).catch(() => undefined);
  }

  take(): Promise<SessionTicket> | undefined {
    const pending = this.#pending;
    this.#pending = undefined;
    const waited = this.#receivedAt === undefined ? 0 : this.now() - this.#receivedAt;
    if (!pending || waited > FIRST_TICKET_MAX_AGE_MS) return undefined;
    return pending.then((ticket) => {
      const elapsed = Math.ceil((this.now() - (this.#receivedAt ?? this.now())) / 1000);
      return ticket.expiresIn === undefined
        ? ticket
        : { ...ticket, expiresIn: Math.max(1, ticket.expiresIn - elapsed) };
    });
  }
}
