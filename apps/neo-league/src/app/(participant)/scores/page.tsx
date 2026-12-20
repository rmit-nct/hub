import type { Metadata } from 'next';
import { requireParticipant } from '@/modules/identity';
import { getMyScores, MyScores } from '@/modules/leaderboard';
import { AutoRefresh, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Scores' };

/** R7.board.own-scores (D20) */
export default async function ScoresPage() {
  await requireParticipant();
  const rows = await getMyScores();
  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh seconds={15} />
      <PageHeader
        title="Your scores"
        description="Speed Points count as soon as you submit; each judge score appears once the judge has scored."
      />
      <MyScores rows={rows} />
    </div>
  );
}
