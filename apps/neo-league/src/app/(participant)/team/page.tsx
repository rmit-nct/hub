import type { Metadata } from 'next';
import Link from 'next/link';
import { WithdrawSection } from '@/modules/attendance';
import { getSettings, requireParticipant } from '@/modules/identity';
import {
  getMyTeam,
  NoTeamPanel,
  RegistrationCounter,
  registrationStatus,
  requestOrigin,
  TeamPanel,
} from '@/modules/teams';
import { formatEventTime, isBefore, isLaterBy } from '@/shared/clock';

export const metadata: Metadata = { title: 'My team' };

export default async function TeamPage() {
  const viewer = await requireParticipant();
  const [settings, status, mine, origin] = await Promise.all([
    getSettings(),
    registrationStatus(),
    getMyTeam(viewer.userId),
    requestOrigin(),
  ]);
  const open =
    !isBefore(settings.registration_opens_at) &&
    isBefore(settings.registration_closes_at);
  const captainChanged = mine
    ? isLaterBy(mine.team.captain_since, mine.team.created_at, 1000)
    : false;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-bold text-2xl">My team</h1>
        <RegistrationCounter status={status} />
      </div>
      {!open ? (
        <p className="rounded-md border p-3 text-sm" role="status">
          {isBefore(settings.registration_opens_at)
            ? `Registration opens ${formatEventTime(settings.registration_opens_at)}.`
            : `Registration closed ${formatEventTime(settings.registration_closes_at)}. Only admins can change teams now.`}
        </p>
      ) : null}
      {mine ? (
        <TeamPanel
          team={mine.team}
          roster={mine.roster}
          viewerId={viewer.userId}
          origin={origin}
          commitmentText={settings.commitment_text}
          closesAtText={formatEventTime(settings.registration_closes_at)}
          captainSinceText={
            captainChanged ? formatEventTime(mine.team.captain_since) : null
          }
          registrationOpen={open}
        >
          {mine.team.status === 'registered' ? (
            <WithdrawSection
              isCaptain={mine.roster.some(
                (r) =>
                  r.user_id === viewer.userId && r.member_role === 'captain'
              )}
              deadlineText={formatEventTime(settings.withdraw_deadline_at)}
            />
          ) : null}
        </TeamPanel>
      ) : open ? (
        <>
          <NoTeamPanel />
          <p className="text-sm">
            No team yet? Find teammates in{' '}
            <Link href="/finder" className="underline">
              Team Finder
            </Link>
            .
          </p>
        </>
      ) : null}
    </div>
  );
}
