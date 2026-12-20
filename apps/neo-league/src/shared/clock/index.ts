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

export function nowMs(): number {
  return Date.now();
}

/** Whole seconds since the epoch; changes once a second (see subscribeSeconds). */
export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** Calls back every second, for live countdowns (useSyncExternalStore). */
export function subscribeSeconds(onTick: () => void): () => void {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

/**
 * Like subscribeSeconds, and calls `onReached` once when this device's clock
 * passes `atMs` (e.g. to reload a page when a checkpoint opens or closes).
 */
export function subscribeSecondsUntil(
  atMs: number,
  onTick: () => void,
  onReached: () => void
): () => void {
  let reached = Date.now() >= atMs;
  const timer = setInterval(() => {
    onTick();
    if (!reached && Date.now() >= atMs) {
      reached = true;
      onReached();
    }
  }, 1000);
  return () => clearInterval(timer);
}

/** Milliseconds since the epoch for an ISO time. */
export function toMs(iso: string): number {
  return new Date(iso).getTime();
}

/** "12:00:00" in Vietnam time. */
export function formatEventClock(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: EVENT_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** Value for <input type="datetime-local" step={1}>, in Vietnam time: "2027-04-17T09:30:00". */
export function toEventLocalInput(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: EVENT_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

/** "2027-04-17-1730" in Vietnam time, for file names. */
export function fileStamp(at: Date = now()): string {
  return fileStampOf(at.toISOString());
}

/** The same for a stored time. */
export function fileStampOf(iso: string): string {
  return toEventLocalInput(iso).slice(0, 16).replace('T', '-').replace(':', '');
}
