import { Notice } from '@/shared/ui';
import type { Dashboard } from '../application/queries';

const STATUS_LABELS: [string, string][] = [
  ['forming', 'Forming'],
  ['registered', 'Registered'],
  ['withdrawn', 'Withdrawn'],
  ['disqualified', 'Disqualified'],
  ['not_participating', 'Not participating'],
  ['no_show', 'No-show'],
];

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border bg-background px-3 py-2">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="font-semibold text-xl tabular-nums">{value}</span>
    </div>
  );
}

/** R8.admin.dashboard + R8.admin.capacity-alerts: the day and registration at a glance. */
export function AdminDashboard({ data }: { data: Dashboard }) {
  return (
    <section className="flex flex-col gap-4" data-testid="admin-dashboard">
      {data.alerts.length > 0 ? (
        <div className="flex flex-col gap-2">
          {data.alerts.map((a) => (
            <Notice key={a.text} tone="warn" role="alert">
              {a.text}
            </Notice>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STATUS_LABELS.map(([key, label]) => (
          <Stat
            key={key}
            label={label}
            value={data.teams_by_status[key] ?? 0}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Withdrawn, last 7 days" value={data.withdrawn_7_days} />
        <Stat label="Teams checked in" value={data.checked_in_teams} />
        <Stat label="People checked in" value={data.checked_in_people} />
        {['cp1', 'cp2', 'cp3'].map((k) => (
          <Stat
            key={k}
            label={`${k.toUpperCase()} submissions`}
            value={data.submissions[k] ?? 0}
          />
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-secondary/60 text-muted-foreground text-xs">
            <tr>
              <th className="px-3 py-2 font-medium">Panel</th>
              <th className="px-3 py-2 font-medium">Judge</th>
              <th className="px-3 py-2 text-right font-medium">
                Scored / assigned
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.judging.map((j) => (
              <tr key={j.panel_no}>
                <td className="px-3 py-2">{j.panel_no}</td>
                <td className="px-3 py-2">
                  {j.judge ?? (
                    <span className="text-destructive">No judge</span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {j.scored} / {j.assigned}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
