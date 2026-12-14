import type { HtmlTagDescriptor, Plugin } from 'vite';
import launch from '../apps/web/launch-screens.json' with { type: 'json' };

export type LaunchScreen = { width: number; height: number; ratio: number };
export const schemes = ['light', 'dark'] as const;

/** Where a screen's launch image lives, in actual pixels. */
export function launchImage(screen: LaunchScreen, scheme: (typeof schemes)[number]) {
  return `/icons/launch/${screen.width * screen.ratio}x${screen.height * screen.ratio}-${scheme}.png`;
}

/** iOS shows the image whose media matches the phone, including its light or dark setting. */
export function launchTags(screens: readonly LaunchScreen[] = launch.screens): HtmlTagDescriptor[] {
  return screens.flatMap((screen) =>
    schemes.map((scheme) => ({
      tag: 'link',
      attrs: {
        rel: 'apple-touch-startup-image',
        media:
          `(device-width: ${screen.width}px) and (device-height: ${screen.height}px) and ` +
          `(-webkit-device-pixel-ratio: ${screen.ratio}) and (orientation: portrait) and ` +
          `(prefers-color-scheme: ${scheme})`,
        href: launchImage(screen, scheme),
      },
      injectTo: 'head' as const,
    })),
  );
}

export function launchScreensPlugin(): Plugin {
  return {
    name: 'launch-screens',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        return context.path.endsWith('avatar-lab.html') ? html : launchTags();
      },
    },
  };
}
