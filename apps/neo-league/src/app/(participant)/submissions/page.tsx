import type { Metadata } from 'next';
import { getTeamCheckins } from '@/modules/attendance';
import { requireParticipant } from '@/modules/identity';
import {
  getSubmissionsOverview,
  SubmissionsBoard,
} from '@/modules/submissions';
import { getMyTeam } from '@/modules/teams';
import { Notice, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Submissions' };

export default async function SubmissionsPage() {
  const viewer = await requireParticipant();
  const mine = await getMyTeam(viewer.userId);
  if (!mine || mine.team.status !== 'registered') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Submissions" />
        <Notice role="status">
          Only registered teams submit checkpoints on Hackathon Day.
        </Notice>
      </div>
    );
  }
  const [checkpoints, checkins] = await Promise.all([
    getSubmissionsOverview(),
    getTeamCheckins(mine.team.id),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Submissions"
        description={`${mine.team.name}: any member may submit, up to 3 times per checkpoint. The latest submission is the one judged.`}
      />
      <SubmissionsBoard
        checkpoints={checkpoints}
        checkedIn={checkins.length > 0}
        names={Object.fromEntries(
          mine.roster.map((r) => [r.user_id, r.full_name])
        )}
      />
    </div>
  );
}
