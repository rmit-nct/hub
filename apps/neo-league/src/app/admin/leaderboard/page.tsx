import type { Metadata } from 'next';
import {
  AdminBoard,
  BoardControls,
  DisplayLinkPanel,
  getAdminBoardExtras,
  getAdminLeaderboard,
  getDisplayToken,
} from '@/modules/leaderboard';
import { requestOrigin } from '@/modules/teams';
import { LiveRefresh, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Leaderboard' };

/** R7.board.admin (+ realtime, freeze, reveal, feed) and R8.control.final-lock. */
export default async function AdminLeaderboardPage() {
  const [rows, extras, token, origin] = await Promise.all([
    getAdminLeaderboard(),
    getAdminBoardExtras(),
    getDisplayToken(),
    requestOrigin(),
  ]);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Leaderboard"
        description="Speed Points count at once; judge scores once the judge has scored."
        aside={<LiveRefresh topics={['board', 'admin']} />}
      />
      {extras ? <BoardControls state={extras} feed={extras.feed} /> : null}
      <AdminBoard rows={rows} />
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-xl tracking-tight">
          Hallway display
        </h2>
        <DisplayLinkPanel url={token ? `${origin}/display/${token}` : null} />
      </section>
    </div>
  );
}
