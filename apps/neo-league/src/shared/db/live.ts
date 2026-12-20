'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';

export type LiveTopic = 'board' | 'queue' | 'admin';
export type LiveStatus = 'connecting' | 'live' | 'slow';

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

function browserClient() {
  client ??= createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
  );
  return client;
}

/**
 * R7.board.realtime: calls `onTick` when one of the topics changes. The tick
 * rows carry no data; the page reloads what it shows from the server. When
 * the WebSocket cannot connect (some networks block it), `onStatus('slow')`
 * tells the caller to poll instead.
 */
export function subscribeLiveTicks(
  topics: LiveTopic[],
  onTick: () => void,
  onStatus: (status: LiveStatus) => void
): () => void {
  const channel = browserClient()
    .channel(
      `nl-live-${topics.join('-')}-${Math.random().toString(36).slice(2)}`
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'nl_live_ticks' },
      (payload) => {
        const topic = (payload.new as { topic?: string }).topic;
        if (topic && (topics as string[]).includes(topic)) onTick();
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onStatus('live');
      else if (
        status === 'CHANNEL_ERROR' ||
        status === 'TIMED_OUT' ||
        status === 'CLOSED'
      ) {
        onStatus('slow');
      }
    });
  return () => {
    void browserClient().removeChannel(channel);
  };
}
