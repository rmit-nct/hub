import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminTeamActions } from '@/modules/attendance';
import { AdminDashboard, getAdminDashboard } from '@/modules/event-control';
import {
  getAdminIdentityData,
  getSettings,
  LoginCodeIssueForm,
  SettingsForm,
  StaffInviteForm,
} from '@/modules/identity';
import { AdminMatching, adminMatching } from '@/modules/matching';
import { FailedEmails, getFailedEmails } from '@/modules/notifications';
import {
  AdminTeamsTable,
  adminListTeams,
  RegistrationCounter,
  registrationStatus,
} from '@/modules/teams';
import { formatEventTime } from '@/shared/clock';
import { LiveRefresh, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Admin console' };

export default async function AdminPage() {
  const [identity, settings, teams, status, matching, dashboard, emails] =
    await Promise.all([
      getAdminIdentityData(),
      getSettings(),
      adminListTeams(),
      registrationStatus(),
      adminMatching(),
      getAdminDashboard(),
      getFailedEmails(),
    ]);
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Admin console"
        description="Every change here asks for a reason and is kept in the audit log."
        aside={
          <span className="flex flex-col items-end gap-1">
            <RegistrationCounter status={status} />
            {/* A stuck email changes no row, so look every minute too. */}
            <LiveRefresh topics={['admin']} alsoEverySeconds={60} />
          </span>
        }
      />
      {dashboard ? (
        <Section title="At a glance" description="Updates by itself.">
          <AdminDashboard data={dashboard} />
        </Section>
      ) : null}
      <div className="grid gap-6 md:grid-cols-2">
        <Section
          title="Failed emails"
          description="Emails are sent within a minute; the ones that failed are listed here."
        >
          <FailedEmails rows={emails ?? []} />
        </Section>
        <Section
          title="One-time login code"
          description="Hackathon Day only, for a participant who cannot sign in. Works once, for 30 minutes."
        >
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <LoginCodeIssueForm />
          </div>
        </Section>
      </div>
      <Section
        title={`Teams (${teams.length})`}
        description="Open a team to change members, the captain or its status."
      >
        <AdminTeamsTable
          rows={teams}
          people={identity.profiles.map((p) => ({
            user_id: p.user_id,
            full_name: p.full_name,
          }))}
          renderExtra={(team) => (
            <AdminTeamActions teamId={team.id} status={team.status} />
          )}
        />
      </Section>
      <Section
        title="Matching"
        description="Review the draft groups, move people, then publish."
      >
        <AdminMatching data={matching} />
      </Section>
      <div className="grid gap-6 md:grid-cols-2">
        <Section title="Invite staff">
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm">
            <StaffInviteForm />
            {identity.invites.length > 0 ? (
              <ul className="flex flex-col divide-y border-t text-sm">
                {identity.invites.map((i) => (
                  <li
                    key={i.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="min-w-0 break-all">{i.email}</span>
                    <span className="flex gap-2 text-xs">
                      <span className="rounded-full bg-secondary px-2 py-0.5 capitalize">
                        {i.role}
                      </span>
                      <span
                        className={
                          i.claimed_at
                            ? 'rounded-full bg-[var(--nl-success-bg)] px-2 py-0.5 text-[var(--nl-success)]'
                            : 'rounded-full bg-[var(--nl-warn-bg)] px-2 py-0.5 text-[var(--nl-warn)]'
                        }
                      >
                        {i.claimed_at ? 'Claimed' : 'Pending'}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Section>
        <Section title="Event settings">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <SettingsForm
              maxTeams={settings.max_teams}
              universities={settings.universities}
              checkinPlace={settings.checkin_place}
            />
          </div>
        </Section>
      </div>
      <Section title="Audit log" description="The latest 50 changes.">
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-secondary/60 text-muted-foreground text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {identity.audit.map((a) => (
                <tr key={a.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground tabular-nums">
                    {formatEventTime(a.at)}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-medium font-mono text-xs">
                      {a.action}
                    </span>
                    <span
                      className="block max-w-56 truncate text-muted-foreground text-xs"
                      title={`${a.target_table}:${a.target_id}`}
                    >
                      {a.target_table}
                    </span>
                  </td>
                  <td className="px-3 py-2">{a.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
