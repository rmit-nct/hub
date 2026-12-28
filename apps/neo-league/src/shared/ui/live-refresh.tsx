'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import {
  type LiveStatus,
  type LiveTopic,
  subscribeLiveTicks,
} from '@/shared/db/live';

/**
 * R7.board.realtime: reloads the page's server data when one of the topics
 * changes (about 2 s, D35); while the live connection is down it reloads
 * every `fallbackSeconds` and says so.
 */
export function LiveRefresh({
  topics,
  fallbackSeconds = 5,
  alsoEverySeconds,
  showStatus = true,
}: {
  topics: LiveTopic[];
  fallbackSeconds?: number;
  /** Also reload this often while live, for what changes with time alone. */
  alsoEverySeconds?: number;
  showStatus?: boolean;
}) {
  const router = useRouter();
  const [store] = useState(() => {
    let status: LiveStatus = 'connecting';
    const listeners = new Set<() => void>();
    let pending: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (pending) return;
      pending = setTimeout(() => {
        pending = null;
        router.refresh();
      }, 300);
    };
    const setStatus = (next: LiveStatus) => {
      // Back online after a gap: catch up on anything missed meanwhile.
      if (next === 'live' && status === 'slow') refresh();
      status = next;
      for (const l of listeners) l();
    };
    return {
      getStatus: () => status,
      subscribe(listener: () => void) {
        listeners.add(listener);
        if (listeners.size > 1) return () => listeners.delete(listener);
        const stop = subscribeLiveTicks(topics, refresh, setStatus);
        // Poll while not live: before the socket opens and whenever it is down.
        const poll = setInterval(() => {
          if (status !== 'live') router.refresh();
        }, fallbackSeconds * 1000);
        const slowIfStuck = setTimeout(() => {
          if (status === 'connecting') setStatus('slow');
        }, 8000);
        const timed = alsoEverySeconds
          ? setInterval(refresh, alsoEverySeconds * 1000)
          : undefined;
        return () => {
          listeners.delete(listener);
          stop();
          clearInterval(timed);
          clearInterval(poll);
          clearTimeout(slowIfStuck);
        };
      },
    };
  });
  const status = useSyncExternalStore(
    store.subscribe,
    store.getStatus,
    () => 'connecting' as LiveStatus
  );
  if (!showStatus) return null;
  return (
    <span
      data-testid="live-status"
      className={
        status === 'live'
          ? 'inline-flex items-center gap-1.5 text-[var(--nl-success)] text-xs'
          : 'inline-flex items-center gap-1.5 text-muted-foreground text-xs'
      }
    >
      <span
        aria-hidden
        className={
          status === 'live'
            ? 'size-2 rounded-full bg-[var(--nl-success)]'
            : 'size-2 rounded-full bg-[var(--nl-amber)]'
        }
      />
      {status === 'live'
        ? 'Live'
        : status === 'slow'
          ? 'Live updates: slow mode'
          : 'Connecting…'}
    </span>
  );
}
