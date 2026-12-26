import type { Metadata } from 'next';
import { DisplayBoard, getDisplay } from '@/modules/leaderboard';
import { LiveRefresh } from '@/shared/ui';

export const metadata: Metadata = {
  title: 'NEO League board',
  robots: { index: false },
};
export const dynamic = 'force-dynamic';

/** R7.board.display: public hallway screen on a secret URL, live (R7.board.realtime). */
export default async function DisplayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const data = await getDisplay((await params).token);
  if (!data) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#0b1220] text-white">
        <p className="text-2xl">Invalid display link</p>
      </main>
    );
  }
  return (
    <>
      <DisplayBoard rows={data.rows} feed={data.feed} state={data.state} />
      <div className="fixed right-4 bottom-4 rounded bg-black/60 px-2 py-1">
        <LiveRefresh topics={['board']} />
      </div>
    </>
  );
}
