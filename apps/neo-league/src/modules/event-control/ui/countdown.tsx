'use client';

import { useState, useSyncExternalStore } from 'react';
import { nowMs, nowSeconds, subscribeSeconds, toMs } from '@/shared/clock';
import { formatCountdown } from '../domain';

/**
 * Time left until `targetIso`, from the server's clock: the difference to
 * this device's clock is measured once, so a wrong phone clock does not move
 * deadlines (R4.control.status-banner).
 */
export function Countdown({
  targetIso,
  serverNowIso,
}: {
  targetIso: string;
  serverNowIso: string;
}) {
  const second = useSyncExternalStore(subscribeSeconds, nowSeconds, () => 0);
  const [skew] = useState(() => toMs(serverNowIso) - nowMs());
  const current = second === 0 ? toMs(serverNowIso) : second * 1000 + skew;
  const left = toMs(targetIso) - current;
  return (
    <span className="font-semibold tabular-nums" suppressHydrationWarning>
      {left > 0 ? formatCountdown(left) : '0:00'}
    </span>
  );
}
