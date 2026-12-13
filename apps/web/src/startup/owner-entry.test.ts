import { expect, it } from 'vitest';
import { FirstTicket } from './owner-entry';

const issued = { ticket: 'a.b.c', bridgeUrl: 'https://bridge.test', expiresIn: 300 };

it('hands out the prefetched ticket once, with its lifetime reduced by the wait', async () => {
  let now = 0;
  const first = new FirstTicket(
    async () => issued,
    () => now,
  );
  await Promise.resolve();
  now = 12_000;
  expect(await first.take()).toEqual({ ...issued, expiresIn: 288 });
  expect(first.take()).toBeUndefined();
});

it('drops a prefetched ticket that waited too long so a fresh one is requested', async () => {
  let now = 0;
  const first = new FirstTicket(
    async () => issued,
    () => now,
  );
  await Promise.resolve();
  now = 90_000;
  expect(first.take()).toBeUndefined();
});
