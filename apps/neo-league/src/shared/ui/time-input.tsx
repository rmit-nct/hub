'use client';

import { Input } from '@ncthub/ui/input';
import { useState } from 'react';
import { toEventLocalInput } from '@/shared/clock';

/**
 * A Vietnam-time field on a page that updates itself: it follows the stored
 * time until someone types in it, then keeps what they typed.
 */
export function TimeInput({
  id,
  name,
  value,
}: {
  id: string;
  name: string;
  /** The stored time (ISO). */
  value: string;
}) {
  const stored = toEventLocalInput(value);
  // A new key shows a new stored time; typing pins the key.
  const [pinned, setPinned] = useState<string | null>(null);
  return (
    <Input
      key={pinned ?? stored}
      id={id}
      name={name}
      type="datetime-local"
      step={1}
      required
      defaultValue={stored}
      onChange={() => setPinned((p) => p ?? stored)}
    />
  );
}
