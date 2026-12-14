/**
 * Hands the installed app over from its launch frame (DESIGN.md, Loading screen).
 * iOS shows one dark launch image whatever the app's appearance, and
 * `holdLaunchFrame` keeps the first painted frames dark to match it. Once the page
 * has painted, a light app crossfades into light; Reduce Motion switches at once.
 */
export function releaseLaunchFrame(root: HTMLElement = document.documentElement): void {
  if (root.dataset.launch === undefined) return;
  const release = () => {
    delete root.dataset.launch;
  };
  // Two frames: the first paints the held dark frame, the second can start the fade.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (still || typeof document.startViewTransition !== 'function') release();
      else document.startViewTransition(release);
    }),
  );
}
