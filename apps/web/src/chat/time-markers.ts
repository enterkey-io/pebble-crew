import tokens from '../../../../design/tokens.json';

// Chat times (DESIGN.md, Timeline): a centered time shows before the day's
// first message and after `chat.time-gap-minutes` of quiet, never on every
// message. Labels read "Today 9:41 AM", "Yesterday 6:02 PM" or "Mon, Dec 8 10:15 AM".

const gapMs = tokens.chat['time-gap-minutes'] * 60_000;

function dayStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function timeLabel(date: Date, now: Date, locale?: string) {
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date);
  const days = Math.round((dayStart(now) - dayStart(date)) / 86_400_000);
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  const day = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
  return `${day} ${time}`;
}

/**
 * One label (or undefined) per timeline item. Items without a date never get a
 * label and don't reset the gap.
 */
export function timeMarkers(
  dates: readonly (Date | undefined)[],
  now: Date,
  locale?: string,
): (string | undefined)[] {
  let previous: Date | undefined;
  return dates.map((date) => {
    if (!date) return undefined;
    const show =
      !previous ||
      dayStart(previous) !== dayStart(date) ||
      date.getTime() - previous.getTime() >= gapMs;
    previous = date;
    return show ? timeLabel(date, now, locale) : undefined;
  });
}
