/** What has to stay true wherever Bombadil wanders in the app. */
import { always, eventually, next, now } from '@antithesishq/bombadil';
import { actions, isAction } from '@antithesishq/bombadil/actions';
import { extract, weighted } from '@antithesishq/bombadil/browser';
import {
  back,
  clicks,
  forward,
  hovers,
  inputs,
  scroll,
} from '@antithesishq/bombadil/browser/defaults/actions';

export {
  noConsoleErrors,
  noUncaughtExceptions,
  noUnhandledPromiseRejections,
} from '@antithesishq/bombadil/browser/defaults/properties';

/**
 * Signing out ends the wandering. The rest leads to a real provider. Bombadil also never types into a
 * password field, which is where a key goes.
 */
const LEAVES_THE_APP = /sign out|sign in|key|connect|revoke/i;
const clicksInTheApp = clicks.filter(
  (action) =>
    !isAction(action, 'Click') ||
    !LEAVES_THE_APP.test(
      `${action.Click.fingerprint.textContent} ${action.Click.fingerprint.accessibleName}`,
    ),
);

/** The app is open and signed in, so there is something to do. */
const started = extract(
  ({ document }) => document.querySelector('[aria-label="Your account"], .chat-title') !== null,
);
export const staysOpen = always(eventually(() => started.current).within(30, 'seconds'));

/** Mostly clicks, as they reach the most of the app. No reloading: starting again takes long. */
export const wandering = weighted([
  [12, clicksInTheApp],
  [4, inputs],
  [2, scroll],
  [1, hovers],
  [1, back],
  [1, forward],
]).when(started);
export const waiting = actions(() => ['Wait']).when(() => !started.current);

const brokenText = extract(({ document }) =>
  /\b(?:undefined|NaN|Invalid Date)\b|\[object Object\]/.test(document.body?.innerText ?? ''),
);
export const noBrokenText = always(() => !brokenText.current);

/** What a person swipes sideways. */
const SWIPED = 'pre, table, [role="tablist"], [data-slot="toggle-group"]';
/** A dialog's control past the side of the screen. */
const cutOffInDialog = extract(({ document, window }) =>
  [...document.querySelectorAll('[role$="dialog"] :is(button, input, textarea)')].some(
    (control) => {
      const { left, right, width } = control.getBoundingClientRect();
      const sticksOut = width > 1 && (left < -1 || right > window.innerWidth + 1);
      return sticksOut && !control.closest(SWIPED);
    },
  ),
);
/** Twice in a row, as things stick out for a moment while they move. */
export const dialogsFit = always(
  now(() => cutOffInDialog.current).implies(next(() => !cutOffInDialog.current)),
);
