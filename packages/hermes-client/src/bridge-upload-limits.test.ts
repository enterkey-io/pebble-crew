import { expect, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { normalizeEndpoint } from '@hermes-client/core';
import { BotBridgeClient } from './bridge';

const FILE_LIMIT = 10 * 1024 * 1024;
const token = 't'.repeat(43);
const connection = 'c'.repeat(43);
const endpoint = normalizeEndpoint('https://personal.example.test/bridge');
const RUNS = { numRuns: 250 };

function sizedFile(size: number): File {
  return {
    size,
    name: 'notes.txt',
    arrayBuffer: async () => new ArrayBuffer(Math.max(size, 0) > 64 ? 1 : Math.max(size, 0)),
  } as File;
}

async function connectedClient() {
  const fetcher = vi.fn<typeof fetch>(async (input) => {
    if (String(input).endsWith('/v1/connect'))
      return Response.json({
        protocol: 'hermes-bot-web.v1',
        connection,
        capabilities: { attachments: true },
      });
    return Response.json({
      result: {
        id: 'f'.repeat(43),
        name: 'notes.txt',
        size: 4,
        kind: 'file',
        state: 'staged',
      },
    });
  });
  const client = new BotBridgeClient(endpoint, token, fetcher);
  await client.connect();
  return { client, fetcher };
}

function independentlyAllowed(size: number): boolean {
  return size > 0 && size <= FILE_LIMIT;
}

it('lets uploadFile send a file only when independent per-file size math allows it', async () => {
  const { client, fetcher } = await connectedClient();
  await fc.assert(
    fc.asyncProperty(
      fc.oneof(
        fc.integer({ min: 0, max: 32 }),
        fc.constantFrom(0, 1, FILE_LIMIT - 1, FILE_LIMIT, FILE_LIMIT + 1),
      ),
      async (size) => {
        fetcher.mockClear();
        const allowed = independentlyAllowed(size);
        if (allowed) {
          await expect(client.uploadFile('session', sizedFile(size))).resolves.toMatchObject({
            name: 'notes.txt',
          });
          expect(fetcher.mock.calls.some(([url]) => String(url).endsWith('/v1/files/upload'))).toBe(
            true,
          );
        } else {
          await expect(client.uploadFile('session', sizedFile(size))).rejects.toMatchObject({
            code: 'INVALID_ATTACHMENT',
          });
          expect(fetcher.mock.calls.some(([url]) => String(url).endsWith('/v1/files/upload'))).toBe(
            false,
          );
        }
      },
    ),
    RUNS,
  );
  client.disconnect();
});

it('accepts 1 byte and 10 MiB, and refuses empty files and 10 MiB plus one', async () => {
  const { client, fetcher } = await connectedClient();
  for (const size of [1, FILE_LIMIT - 1, FILE_LIMIT]) {
    fetcher.mockClear();
    await expect(client.uploadFile('session', sizedFile(size))).resolves.toMatchObject({
      id: 'f'.repeat(43),
    });
  }
  for (const size of [0, FILE_LIMIT + 1]) {
    fetcher.mockClear();
    await expect(client.uploadFile('session', sizedFile(size))).rejects.toMatchObject({
      code: 'INVALID_ATTACHMENT',
    });
    expect(fetcher.mock.calls.some(([url]) => String(url).endsWith('/v1/files/upload'))).toBe(
      false,
    );
  }
  client.disconnect();
});
