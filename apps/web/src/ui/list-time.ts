// Chat list times (DESIGN.md, Chat rows): "9:12 AM" today, "Yesterday",
// a weekday within the last week, then "Dec 4" (with the year when it differs).

function dayStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Hermes reports activity in epoch seconds; accept milliseconds too. */
export function activityDate(value: number | undefined) {
  if (!value || !Number.isFinite(value) || value <= 0) return undefined;
  return new Date(value > 1e12 ? value : value * 1000);
}

export function listTime(date: Date, now: Date, locale?: string) {
  const days = Math.round((dayStart(now) - dayStart(date)) / 86_400_000);
  if (days <= 0)
    return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date);
  if (days === 1) return 'Yesterday';
  if (days < 7) return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(date);
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}
