/**
 * The only place that reads the system clock. Official deadlines are checked
 * in the database against `now()`; the app uses this only to display times,
 * always in Vietnam time.
 */
export const EVENT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export function now(): Date {
  return new Date();
}

export function isBefore(iso: string, at: Date = now()): boolean {
  return at.getTime() < new Date(iso).getTime();
}

/** "Sat, 4 Apr 2027, 23:59 (Vietnam time)" */
export function formatEventTime(iso: string): string {
  const text = new Intl.DateTimeFormat('en-GB', {
    timeZone: EVENT_TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
  return `${text} (Vietnam time)`;
}

/** True when `later` is more than `ms` after `earlier` (both ISO strings). */
export function isLaterBy(later: string, earlier: string, ms: number): boolean {
  return new Date(later).getTime() - new Date(earlier).getTime() > ms;
}
