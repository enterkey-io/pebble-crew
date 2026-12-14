import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import launch from '../apps/web/launch-screens.json' with { type: 'json' };
import { launchImage, launchTags, schemes } from '../scripts/launch-screens-plugin';

function pixels(path: string) {
  const png = readFileSync(`apps/web/public${path}`);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

describe('iPhone launch images', () => {
  it('has a light and a dark image the exact pixel size of every listed screen', () => {
    for (const screen of launch.screens)
      for (const scheme of schemes)
        expect(pixels(launchImage(screen, scheme)), launchImage(screen, scheme)).toEqual([
          screen.width * screen.ratio,
          screen.height * screen.ratio,
        ]);
  });

  it('links each image for its own screen and appearance only', () => {
    const tags = launchTags();
    expect(tags).toHaveLength(launch.screens.length * 2);
    expect(new Set(tags.map((tag) => tag.attrs!.media)).size).toBe(tags.length);
    const [light, dark] = launchTags([{ width: 393, height: 852, ratio: 3 }]);
    expect(light!.attrs).toEqual({
      rel: 'apple-touch-startup-image',
      media:
        '(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) ' +
        'and (orientation: portrait) and (prefers-color-scheme: light)',
      href: '/icons/launch/1179x2556-light.png',
    });
    expect(dark!.attrs).toMatchObject({
      media: expect.stringContaining('(prefers-color-scheme: dark)'),
      href: '/icons/launch/1179x2556-dark.png',
    });
  });
});
