import type { Metadata } from 'next';
import { requireParticipant } from '@/modules/identity';
import {
  getMyScores,
  getPublicBoardState,
  MyScores,
} from '@/modules/leaderboard';
import { LiveRefresh, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Scores' };

/** R7.board.own-scores (D20), hidden during the Freeze until the Reveal (D27). */
export default async function ScoresPage() {
  await requireParticipant();
  const [rows, state] = await Promise.all([
    getMyScores(),
    getPublicBoardState(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Your scores"
        description="Speed Points count as soon as you submit; each judge score appears once the judge has scored."
        aside={<LiveRefresh topics={['board']} />}
      />
      <MyScores
        rows={rows}
        hidden={state?.scores_hidden ?? false}
        revealAt={state?.reveal_at ?? null}
      />
    </div>
  );
}
