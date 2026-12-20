'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';

/**
 * Reloads the page's server data every `seconds` while it is open (judge
 * queue, live boards). Renders nothing.
 */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  const [subscribe] = useState(() => () => {
    const timer = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(timer);
  });
  useSyncExternalStore(
    subscribe,
    () => 0,
    () => 0
  );
  return null;
}
