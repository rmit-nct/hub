import type { Metadata } from 'next';
import {
  AdminBoard,
  DisplayLinkPanel,
  getAdminLeaderboard,
  getDisplayToken,
} from '@/modules/leaderboard';
import { requestOrigin } from '@/modules/teams';
import { AutoRefresh, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Leaderboard' };

/** R7.board.admin: live board (refreshes every 5 s) and the hallway display link. */
export default async function AdminLeaderboardPage() {
  const [rows, token, origin] = await Promise.all([
    getAdminLeaderboard(),
    getDisplayToken(),
    requestOrigin(),
  ]);
  return (
    <div className="flex flex-col gap-8">
      <AutoRefresh seconds={5} />
      <PageHeader
        title="Leaderboard"
        description="Live: updates every 5 seconds. Speed Points count at once; judge scores once the judge has scored."
      />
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
