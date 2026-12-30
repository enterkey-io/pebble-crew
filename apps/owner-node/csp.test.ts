import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ownerPolicy } from './csp';

describe('owner content security policy', () => {
  const policy = ownerPolicy(
    readFileSync('apps/web/public/_headers', 'utf8').match(/Content-Security-Policy: (.*)/)![1]!,
    'https://crew.example.test',
  );
  const connect = policy.match(/connect-src ([^;]*)/)![1]!.split(' ');

  it('allows only this server and the voice providers', () => {
    expect(connect).toEqual([
      "'self'",
      'wss://crew.example.test',
      'wss://api.elevenlabs.io',
      'wss://api.x.ai',
    ]);
  });
});
