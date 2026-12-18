import type { Metadata } from 'next';
import { AdminTeamActions } from '@/modules/attendance';
import {
  getAdminIdentityData,
  getSettings,
  SettingsForm,
  StaffInviteForm,
} from '@/modules/identity';
import { AdminMatching, adminMatching } from '@/modules/matching';
import {
  AdminTeamsTable,
  adminListTeams,
  RegistrationCounter,
  registrationStatus,
} from '@/modules/teams';

export const metadata: Metadata = { title: 'Admin console' };

export default async function AdminPage() {
  const [identity, settings, teams, status, matching] = await Promise.all([
    getAdminIdentityData(),
    getSettings(),
    adminListTeams(),
    registrationStatus(),
    adminMatching(),
  ]);
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-bold text-2xl">Admin console</h1>
        <RegistrationCounter status={status} />
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-xl">Teams ({teams.length})</h2>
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
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-xl">Matching</h2>
        <AdminMatching data={matching} />
      </section>
      <section className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold text-xl">Invite staff</h2>
          <StaffInviteForm />
          <ul className="text-sm">
            {identity.invites.map((i) => (
              <li key={i.id}>
                {i.email} · {i.role} · {i.claimed_at ? 'claimed' : 'pending'}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="font-semibold text-xl">Event settings</h2>
          <SettingsForm
            maxTeams={settings.max_teams}
            universities={settings.universities}
          />
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-xl">Audit log (latest 50)</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {identity.audit.map((a) => (
            <li key={a.id} className="font-mono text-xs">
              {a.at} · {a.action} · {a.target_table}:{a.target_id}{' '}
              {a.reason ? `· “${a.reason}”` : ''}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
