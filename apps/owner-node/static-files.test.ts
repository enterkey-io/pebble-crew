import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { StaticFiles } from './static-files';

const root = mkdtempSync(join(tmpdir(), 'pebble-static-'));
mkdirSync(join(root, 'assets'));
const script = 'export const app = "' + 'pebble '.repeat(400) + '";\n';
writeFileSync(join(root, 'assets', 'workspace-abc123.js'), script);
writeFileSync(join(root, 'index.html'), '<!doctype html><title>Pebble</title>');
const files = new StaticFiles(root);

describe('owner static files', () => {
  it('sends hashed assets compressed and cacheable for a year', async () => {
    const br = await files.read('/assets/workspace-abc123.js', 'gzip, deflate, br');
    expect(br?.headers).toMatchObject({
      'Content-Encoding': 'br',
      'Cache-Control': 'public, max-age=31536000, immutable',
      Vary: 'Accept-Encoding',
    });
    expect(brotliDecompressSync(br!.body).toString()).toBe(script);
    expect(br!.body.length).toBeLessThan(script.length / 4);

    const gz = await files.read('/assets/workspace-abc123.js', 'gzip, br;q=0');
    expect(gz?.headers['Content-Encoding']).toBe('gzip');
    expect(gunzipSync(gz!.body).toString()).toBe(script);

    const plain = await files.read('/assets/workspace-abc123.js', '');
    expect(plain?.headers['Content-Encoding']).toBeUndefined();
    expect(plain?.body.toString()).toBe(script);
  });

  it('leaves the app page uncached so a new release loads on the next open', async () => {
    const page = await files.read('/', 'br');
    expect(page?.headers).toEqual({ 'Content-Type': 'text/html; charset=utf-8' });
  });

  it('refuses paths outside the build and unknown file types', async () => {
    expect(await files.read('/%2e%2e/secret.js', 'br')).toBeUndefined();
    expect(await files.read('/assets/notes.exe', 'br')).toBeUndefined();
  });
});
