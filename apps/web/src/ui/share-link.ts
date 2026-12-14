/**
 * Shares a link through the system share sheet where there is one (iPhone,
 * Android, Safari), and copies it otherwise. Resolves to what happened so the
 * caller can confirm a copy; a share the person dismisses is not an error.
 */
export async function shareLink(
  title: string,
  url: string,
  host: Pick<Navigator, 'share' | 'clipboard'> = navigator,
): Promise<'shared' | 'copied' | 'dismissed'> {
  if (typeof host.share === 'function') {
    try {
      await host.share({ title, url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'dismissed';
    }
  }
  await host.clipboard.writeText(url);
  return 'copied';
}

/** The address that opens a pebble's chat in this Pebble Crew. */
export function pebbleChatUrl(profile: string, origin = location.origin) {
  return `${origin}/#chat=${encodeURIComponent(profile)}`;
}
