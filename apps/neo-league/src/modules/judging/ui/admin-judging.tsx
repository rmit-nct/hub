import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import type { ReactNode } from 'react';
import { ActionForm } from '@/shared/ui';
import {
  moveSubmissionAction,
  setPanelJudgeAction,
} from '../application/actions';

interface Panel {
  panel_no: number;
  judge_id: string | null;
}
interface Judge {
  id: string;
  email: string;
}
export interface OverviewRow {
  submission_id: string;
  checkpoint_key: string;
  team_name: string;
  team_no: number | null;
  panel_no: number | null;
  judge_email: string | null;
  judge_total: number | null;
  override_total: number | null;
  not_genuine: boolean;
  not_genuine_note: string | null;
  speed_points: number;
  speed_place: number | null;
  speed_revoked: boolean;
  scored_by: string | null;
}

const selectClass =
  'h-9 rounded-md border bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring';

/**
 * R5.judge.panels + R5.judge.replace: one judge per panel, with a reason. The
 * current judge is text and the select always starts empty, so a live update
 * (R8.admin.hackathon-live) neither changes a choice nor shows an old judge.
 * The current one stays in the list: removing a chosen option would make the
 * browser jump to another one.
 */
export function AdminPanels({
  panels,
  judges,
}: {
  panels: Panel[];
  judges: Judge[];
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {panels.map((p) => {
        const current = judges.find((j) => j.id === p.judge_id)?.email;
        return (
          <li
            key={p.panel_no}
            className="rounded-xl border bg-card p-4 shadow-sm"
          >
            <ActionForm
              action={setPanelJudgeAction}
              submitLabel="Save"
              size="sm"
            >
              <input type="hidden" name="panel" value={p.panel_no} />
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`panel-${p.panel_no}`}>
                  Panel {p.panel_no}
                </Label>
                <p
                  className={
                    p.judge_id
                      ? 'break-all text-sm'
                      : 'text-destructive text-sm'
                  }
                >
                  {p.judge_id
                    ? (current ?? 'Judge without an invite')
                    : 'No judge'}
                </p>
                <select
                  id={`panel-${p.panel_no}`}
                  name="judgeId"
                  defaultValue=""
                  className={selectClass}
                  required
                >
                  <option value="" disabled>
                    {p.judge_id ? 'Replace with…' : 'Choose a judge'}
                  </option>
                  {judges.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.email}
                      {j.id === p.judge_id ? ' (current)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                name="reason"
                placeholder="Reason (audit log)"
                required
                aria-label={`Reason for panel ${p.panel_no}`}
              />
            </ActionForm>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * R5.judge.assign / reassign / flag: the split per checkpoint and panel,
 * with Move, the flags, and room for scoring actions.
 */
export function AdminSplit({
  rows,
  renderActions,
}: {
  rows: OverviewRow[];
  renderActions: (row: OverviewRow) => ReactNode;
}) {
  if (rows.length === 0) {
    return <p className="text-muted-foreground text-sm">No submissions yet.</p>;
  }
  const keys = [...new Set(rows.map((r) => r.checkpoint_key))];
  return (
    <div className="flex flex-col gap-6">
      {keys.map((key) => (
        <section key={key} className="flex flex-col gap-2">
          <h3 className="font-semibold">{key.toUpperCase()}</h3>
          <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-secondary/60 text-muted-foreground text-xs">
                <tr>
                  <th className="px-3 py-2 font-medium">Panel</th>
                  <th className="px-3 py-2 font-medium">Team</th>
                  <th className="px-3 py-2 font-medium">Score</th>
                  <th className="px-3 py-2 font-medium">Speed</th>
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows
                  .filter((r) => r.checkpoint_key === key)
                  .map((r) => (
                    <tr key={r.submission_id} className="align-top">
                      <td className="whitespace-nowrap px-3 py-2">
                        {r.panel_no ?? '—'}
                        <span
                          className={
                            r.judge_email
                              ? 'block text-muted-foreground text-xs'
                              : 'block text-destructive text-xs'
                          }
                        >
                          {r.judge_email ?? 'Unassigned'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-medium">{r.team_name}</span>
                        <span className="block text-muted-foreground text-xs">
                          Team {r.team_no ?? '—'}
                        </span>
                        {r.not_genuine ? (
                          <span className="mt-1 block rounded bg-destructive/10 px-2 py-1 text-destructive text-xs">
                            Flagged: {r.not_genuine_note}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                        {r.override_total !== null ? (
                          <>
                            {Number(r.override_total).toFixed(1)}{' '}
                            <span className="rounded bg-[var(--nl-warn-bg)] px-1 text-[var(--nl-warn)] text-xs">
                              adjusted
                            </span>
                            <span className="block text-muted-foreground text-xs">
                              judge {r.judge_total ?? '—'}
                            </span>
                          </>
                        ) : (
                          (r.judge_total ?? (
                            <span className="text-muted-foreground">
                              pending
                            </span>
                          ))
                        )}
                        {r.scored_by ? (
                          <span className="block text-muted-foreground text-xs">
                            by {r.scored_by}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                        {r.speed_revoked ? (
                          <span className="text-destructive">revoked</span>
                        ) : (
                          <>
                            {r.speed_points}
                            {r.speed_place ? (
                              <span className="text-muted-foreground text-xs">
                                {' '}
                                (#{r.speed_place})
                              </span>
                            ) : null}
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-start gap-2">
                          <ActionForm
                            action={moveSubmissionAction}
                            submitLabel="Move"
                            variant="outline"
                            size="sm"
                            className="flex flex-wrap items-center gap-2"
                            reason={{
                              title: `Move ${r.team_name} to another panel?`,
                              body:
                                r.judge_total !== null
                                  ? 'This submission is already scored: tick the box to delete that score.'
                                  : undefined,
                              confirmLabel: 'Move',
                            }}
                          >
                            <input
                              type="hidden"
                              name="submissionId"
                              value={r.submission_id}
                            />
                            <select
                              name="panel"
                              defaultValue=""
                              required
                              aria-label={`New panel for ${r.team_name}`}
                              className={selectClass}
                            >
                              <option value="" disabled>
                                Panel…
                              </option>
                              {[1, 2, 3, 4, 5].map((n) => (
                                <option key={n} value={n}>
                                  Panel {n}
                                  {n === r.panel_no ? ' (current)' : ''}
                                </option>
                              ))}
                            </select>
                            {r.judge_total !== null ? (
                              <label className="flex items-center gap-1 text-xs">
                                <input
                                  type="checkbox"
                                  name="deleteScore"
                                  className="size-4"
                                />
                                delete score
                              </label>
                            ) : null}
                          </ActionForm>
                          {renderActions(r)}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
