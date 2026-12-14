import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const tokens = JSON.parse(read('../../../design/tokens.json')) as {
  color: Record<string, { dark: string; light: string }>;
};
const css = read('../public/offline.css');
const html = read('../public/offline.html');

/** Custom property values declared in a CSS block. */
function values(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );
}

describe('offline page', () => {
  it('uses the design tokens in both themes', () => {
    const [dark, light] = css.split('@media (prefers-color-scheme: light)');
    for (const [theme, block] of [
      ['dark', dark!],
      ['light', light!],
    ] as const) {
      const declared = values(block);
      expect(Object.keys(declared).length).toBeGreaterThan(3);
      for (const [name, value] of Object.entries(declared))
        expect(value.toLowerCase()).toBe(tokens.color[name]![theme].toLowerCase());
    }
  });

  it('keeps its content clear of the iOS system areas', () => {
    expect(html).toContain('viewport-fit=cover');
    expect(css).toMatch(/env\(safe-area-inset-top/);
    expect(css).toMatch(/env\(safe-area-inset-bottom/);
  });
});
