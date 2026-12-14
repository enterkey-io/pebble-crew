import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import launch from '../apps/web/launch-screens.json' with { type: 'json' };
import { launchImage, launchTags } from '../scripts/launch-screens-plugin';

function pixels(path: string) {
  const png = readFileSync(`apps/web/public${path}`);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

describe('iPhone launch images', () => {
  it('has one image the exact pixel size of every listed screen', () => {
    for (const screen of launch.screens)
      expect(pixels(launchImage(screen)), launchImage(screen)).toEqual([
        screen.width * screen.ratio,
        screen.height * screen.ratio,
      ]);
  });

  it('starts dark whatever the phone appearance: iOS never swaps it for the app theme', () => {
    const tags = launchTags();
    expect(tags).toHaveLength(launch.screens.length);
    expect(new Set(tags.map((tag) => tag.attrs!.media)).size).toBe(tags.length);
    const [only] = launchTags([{ width: 393, height: 852, ratio: 3 }]);
    expect(only!.attrs).toEqual({
      rel: 'apple-touch-startup-image',
      media:
        '(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) ' +
        'and (orientation: portrait)',
      href: '/icons/launch/1179x2556.png',
    });
    for (const tag of tags) expect(String(tag.attrs!.media)).not.toContain('prefers-color-scheme');
  });
});
