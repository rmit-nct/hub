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
import { PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Hackathon Day' };

export default async function HackathonAdminPage() {
  const [plan, settings, counts, checkins] = await Promise.all([
    getDayPlan(),
    getSettings(),
    getCheckinCounts(),
    adminRecentCheckins(),
  ]);
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Hackathon Day"
        description="Checkpoint times, judging and the rubric. Every change asks for a reason and is kept in the audit log."
      />
      <Section
        title="Checkpoints"
        description="Submissions count only if the server receives them before the closing second (Vietnam time)."
      >
        <AdminDayPlan plan={plan} />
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
