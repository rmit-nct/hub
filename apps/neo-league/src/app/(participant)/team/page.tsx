import type { Metadata } from 'next';
import Link from 'next/link';
import {
  CheckinCard,
  getMyCheckinCode,
  getTeamCheckins,
  WithdrawSection,
} from '@/modules/attendance';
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
import { Notice, PageHeader } from '@/shared/ui';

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
  const [code, checkins] =
    mine?.team.status === 'registered'
      ? await Promise.all([getMyCheckinCode(), getTeamCheckins(mine.team.id)])
      : [null, []];
  const showCheckin =
    mine?.team.status === 'registered' &&
    !isBefore(settings.qr_visible_from) &&
    isBefore(settings.checkin_closes_at);
  const captainChanged = mine
    ? isLaterBy(mine.team.captain_since, mine.team.created_at, 1000)
    : false;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My team"
        description={`Teams have 3 or 4 members. Registration closes ${formatEventTime(settings.registration_closes_at)}.`}
        aside={<RegistrationCounter status={status} />}
      />
      {!open ? (
        <Notice role="status">
          {isBefore(settings.registration_opens_at)
            ? `Registration opens ${formatEventTime(settings.registration_opens_at)}.`
            : `Registration closed ${formatEventTime(settings.registration_closes_at)}. Only admins can change teams now.`}
        </Notice>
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
          {showCheckin ? (
            <CheckinCard
              code={code}
              origin={origin}
              members={mine.roster}
              checkins={checkins}
            />
          ) : null}
          {mine.team.status === 'registered' ? (
            <WithdrawSection
              isCaptain={
                isBefore(settings.withdraw_deadline_at) &&
                mine.roster.some(
                  (r) =>
                    r.user_id === viewer.userId && r.member_role === 'captain'
                )
              }
              deadlineText={formatEventTime(settings.withdraw_deadline_at)}
            />
          ) : null}
        </TeamPanel>
      ) : open ? (
        <>
          <NoTeamPanel />
          <p className="text-muted-foreground text-sm">
            No teammates yet? Meet people and open teams in{' '}
            <Link
              href="/finder"
              className="font-medium text-primary underline underline-offset-4"
            >
              Team Finder
            </Link>
            .
          </p>
        </>
      ) : null}
    </div>
  );
}
