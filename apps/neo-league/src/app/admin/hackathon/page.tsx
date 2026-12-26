import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import {
  AdminCheckins,
  adminRecentCheckins,
  CheckinCounts,
  getCheckinCounts,
} from '@/modules/attendance';
import {
  AdminDayPlan,
  DaySettingsForm,
  getDayPlan,
} from '@/modules/event-control';
import { getSettings } from '@/modules/identity';
import { AdminPanels, AdminSplit, getAdminJudging } from '@/modules/judging';
import { ScoreActions } from '@/modules/scoring';
import { LiveRefresh, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Hackathon Day' };

export default async function HackathonAdminPage() {
  const [plan, settings, counts, checkins, judging] = await Promise.all([
    getDayPlan(),
    getSettings(),
    getCheckinCounts(),
    adminRecentCheckins(),
    getAdminJudging(),
  ]);
  const maxScore = Object.fromEntries(plan.map((c) => [c.key, c.max_score]));
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Hackathon Day"
        description="Checkpoint times, judging and the rubric. Every change asks for a reason and is kept in the audit log."
        // Opening times and new judges send no signal, so look every minute too.
        aside={<LiveRefresh topics={['admin']} alsoEverySeconds={60} />}
      />
      <Section
        title="Checkpoints"
        description="Submissions count only if the server receives them before the closing second (Vietnam time)."
      >
        <AdminDayPlan plan={plan} />
      </Section>
      <Section
        title="Judges and panels"
        description="Five panels, one judge each. When a checkpoint closes, its teams are split evenly in team-number order; extra teams go to the lowest panels. Replacing a judge keeps the scores already given."
      >
        <AdminPanels panels={judging.panels} judges={judging.judges} />
      </Section>
      <Section
        title="Judging"
        description="Who scores what, flags from judges, Speed Points and overrides. Every change asks for a reason."
      >
        <AdminSplit
          rows={judging.overview}
          renderActions={(r) => (
            <ScoreActions
              submissionId={r.submission_id}
              teamName={r.team_name}
              maxScore={maxScore[r.checkpoint_key] ?? 25}
              speedRevoked={r.speed_revoked}
              hasSpeed={r.speed_points > 0}
            />
          )}
        />
      </Section>
      <Section
        title="Check-in"
        description="Check-in staff scan codes on the Check-in page. Undo a mistaken check-in here."
      >
        {counts ? (
          <CheckinCounts
            teams={counts.teams_checked_in}
            people={counts.people_checked_in}
            registered={counts.registered_teams}
          />
        ) : null}
        <AdminCheckins rows={checkins} />
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <DaySettingsForm
            qrVisibleFrom={settings.qr_visible_from}
            checkinOpensAt={settings.checkin_opens_at}
            checkinClosesAt={settings.checkin_closes_at}
          />
        </div>
      </Section>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-semibold text-xl tracking-tight">{title}</h2>
        {description ? (
          <p className="text-muted-foreground text-sm">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
