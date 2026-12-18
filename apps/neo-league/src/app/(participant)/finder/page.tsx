import type { Metadata } from 'next';
import { getSettings, requireParticipant } from '@/modules/identity';
import { FinderView, getFinderData } from '@/modules/matching';
import { getMyTeam } from '@/modules/teams';
import { formatEventTime } from '@/shared/clock';

export const metadata: Metadata = { title: 'Team Finder' };

export default async function FinderPage() {
  const viewer = await requireParticipant();
  const [settings, mine, data] = await Promise.all([
    getSettings(),
    getMyTeam(viewer.userId),
    getFinderData(viewer.userId),
  ]);
  const me = mine?.roster.find((r) => r.user_id === viewer.userId);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-bold text-2xl">Team Finder</h1>
      {data.closed ? (
        <p
          className="rounded-md border p-3 text-sm"
          role="status"
          data-testid="finder-closed"
        >
          Team Finder is open from {formatEventTime(settings.finder_opens_at)}{' '}
          to {formatEventTime(settings.finder_closes_at)}.
        </p>
      ) : (
        <FinderView
          data={data}
          team={
            mine
              ? {
                  isCaptain: me?.member_role === 'captain',
                  open: mine.team.open_to_members,
                  lookingFor: mine.team.looking_for,
                  full: mine.roster.length >= 4,
                }
              : null
          }
        />
      )}
    </div>
  );
}
