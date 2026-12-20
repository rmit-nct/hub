import type { Metadata } from 'next';
import { DisplayBoard, getDisplayBoard } from '@/modules/leaderboard';
import { AutoRefresh } from '@/shared/ui';

export const metadata: Metadata = {
  title: 'NEO League board',
  robots: { index: false },
};
export const dynamic = 'force-dynamic';

/** R7.board.display: public hallway screen on a secret URL; refreshes every 5 s. */
export default async function DisplayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const rows = await getDisplayBoard((await params).token);
  if (!rows) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#0b1220] text-white">
        <p className="text-2xl">Invalid display link</p>
      </main>
    );
  }
  return (
    <>
      <AutoRefresh seconds={5} />
      <DisplayBoard rows={rows} />
    </>
  );
}
