import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';

const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain; charset=utf-8',
};
const compressible = new Set(['.js', '.css', '.ttf', '.json', '.svg']);
const brotli = promisify(brotliCompress);
const deflate = promisify(gzip);

/** Vite names every file under /assets/ by content hash, so a URL never changes meaning. */
const IMMUTABLE = 'public, max-age=31536000, immutable';

export type StaticFile = {
  body: Buffer;
  headers: Record<string, string>;
};

function encodingFor(accept: string): 'br' | 'gzip' | undefined {
  const offered = accept
    .toLowerCase()
    .split(',')
    .map((part) => part.trim().split(';'))
    .filter(([, quality]) => !quality || !/^q=0(?:\.0*)?$/.test(quality.trim()))
    .map(([name]) => name);
  return offered.includes('br') ? 'br' : offered.includes('gzip') ? 'gzip' : undefined;
}

/**
 * Serves the built web app. Hashed assets are cacheable for a year and sent brotli or
 * gzip compressed; each encoding is made once per process. Everything else keeps the
 * deployment's default headers (no-store), so a release is picked up on the next open.
 */
export class StaticFiles {
  readonly #encoded = new Map<string, Promise<Buffer>>();

  constructor(private readonly root: string) {}

  async read(pathname: string, acceptEncoding = ''): Promise<StaticFile | undefined> {
    const path = resolve(
      this.root,
      '.' +
        decodeURIComponent(
          pathname === '/' ? '/index.html' : pathname === '/install' ? '/install.html' : pathname,
        ),
    );
    const type = mime[extname(path)];
    if (!path.startsWith(this.root + sep) || !type) return undefined;
    const body = await readFile(path);
    if (!pathname.startsWith('/assets/')) return { body, headers: { 'Content-Type': type } };
    const headers: Record<string, string> = {
      'Content-Type': type,
      'Cache-Control': IMMUTABLE,
      Vary: 'Accept-Encoding',
    };
    const encoding = compressible.has(extname(path)) ? encodingFor(acceptEncoding) : undefined;
    if (!encoding) return { body, headers };
    const key = `${encoding}:${path}`;
    let encoded = this.#encoded.get(key);
    if (!encoded) {
      encoded =
        encoding === 'br'
          ? brotli(body, {
              params: {
                [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
                [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
              },
            })
          : deflate(body, { level: constants.Z_BEST_COMPRESSION });
      this.#encoded.set(key, encoded);
      encoded.catch(() => this.#encoded.delete(key));
    }
    return { body: await encoded, headers: { ...headers, 'Content-Encoding': encoding } };
  }
}
