import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Record<string, unknown>;

describe('installed app manifest', () => {
  const manifest = read('../public/manifest.webmanifest') as {
    theme_color: string;
    background_color: string;
    icons: { src: string; purpose?: string }[];
  };
  const tokens = read('../../../design/tokens.json') as {
    color: { background: { dark: string } };
  };

  it('launches and tints with the app background', () => {
    expect(manifest.background_color).toBe(tokens.color.background.dark);
    expect(manifest.theme_color).toBe(tokens.color.background.dark);
  });

  it('declares the maskable icon on its own', () => {
    // A combined "any maskable" icon is cropped when shown unmasked.
    expect(manifest.icons.map((icon) => icon.purpose ?? 'any')).toEqual(
      expect.arrayContaining(['any', 'maskable']),
    );
    for (const icon of manifest.icons) expect(icon.purpose ?? 'any').toMatch(/^(any|maskable)$/);
  });
});
