import type { HtmlTagDescriptor, Plugin } from 'vite';
import launch from '../apps/web/launch-screens.json' with { type: 'json' };

export type LaunchScreen = { width: number; height: number; ratio: number };

/** Where a screen's launch image lives, in actual pixels. */
export function launchImage(screen: LaunchScreen) {
  return `/icons/launch/${screen.width * screen.ratio}x${screen.height * screen.ratio}.png`;
}

/**
 * One dark launch image per screen. iOS fixes an installed app's launch image when
 * it is added to the Home Screen and never swaps it for the app's appearance, so the
 * app always launches dark and fades into light itself (DESIGN.md, Loading screen).
 */
export function launchTags(screens: readonly LaunchScreen[] = launch.screens): HtmlTagDescriptor[] {
  return screens.map((screen) => ({
    tag: 'link',
    attrs: {
      rel: 'apple-touch-startup-image',
      media:
        `(device-width: ${screen.width}px) and (device-height: ${screen.height}px) and ` +
        `(-webkit-device-pixel-ratio: ${screen.ratio}) and (orientation: portrait)`,
      href: launchImage(screen),
    },
    injectTo: 'head' as const,
  }));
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
