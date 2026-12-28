'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { nowMs, nowSeconds, subscribeSecondsUntil, toMs } from '@/shared/clock';
import { formatCountdown } from '../domain';

interface Props {
  targetIso: string;
  serverNowIso: string;
}

/**
 * Time left until `targetIso`, from the server's clock: the difference to
 * this device's clock is measured once, so a wrong phone clock does not move
 * deadlines. When the time is reached the page reloads its data, so the
 * banner moves on to the next checkpoint (R4.control.status-banner).
 */
export function Countdown(props: Props) {
  // A new target starts a new countdown, so every change reloads the page's data.
  return <Ticker key={props.targetIso} {...props} />;
}

function Ticker({ targetIso, serverNowIso }: Props) {
  const router = useRouter();
  const [skew] = useState(() => toMs(serverNowIso) - nowMs());
  const [subscribe] = useState(
    () => (onTick: () => void) =>
      subscribeSecondsUntil(toMs(targetIso) - skew + 1000, onTick, () =>
        router.refresh()
      )
  );
  const second = useSyncExternalStore(subscribe, nowSeconds, () => 0);
  const current = second === 0 ? toMs(serverNowIso) : second * 1000 + skew;
  const left = toMs(targetIso) - current;
  return (
    <span className="font-semibold tabular-nums" suppressHydrationWarning>
      {left > 0 ? formatCountdown(left) : '0:00'}
    </span>
  );
}
