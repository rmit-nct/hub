import { formatScore, ordinal } from '@/modules/scoring';
import { ActionForm, CopyButton } from '@/shared/ui';
import { rotateDisplayAction } from '../application/actions';
import type { BoardRow } from '../application/queries';
import { lineAfter } from '../domain';

function Speed({
  points,
  place,
}: {
  points: number | null;
  place: number | null;
}) {
  if (!place || place > 5)
    return <span className="text-muted-foreground">0</span>;
  return (
    <span className="tabular-nums">
      {points}
      <span className="text-muted-foreground text-xs"> {ordinal(place)}</span>
    </span>
  );
}

/** R7.board.admin: every ranked team, live (the page refreshes itself). */
export function AdminBoard({ rows }: { rows: BoardRow[] }) {
  if (rows.length === 0)
    return (
      <p className="text-muted-foreground text-sm">No ranked teams yet.</p>
    );
  const ranks = rows.map((r) => r.rank ?? 0);
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
      <table className="w-full text-left text-sm" data-testid="admin-board">
        <thead className="border-b bg-secondary/60 text-muted-foreground text-xs">
          <tr>
            <th className="px-3 py-2 font-medium">#</th>
            <th className="px-3 py-2 font-medium">Team</th>
            <th className="px-3 py-2 text-right font-medium">CP1</th>
            <th className="px-3 py-2 text-right font-medium">CP2</th>
            <th className="px-3 py-2 text-right font-medium">CP3</th>
            <th className="px-3 py-2 text-right font-medium">
              Speed 1 · 2 · 3
            </th>
            <th className="px-3 py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.team_id}
              className={
                lineAfter(ranks, i)
                  ? 'border-b-4 border-b-[var(--nl-amber)]'
                  : 'border-b'
              }
            >
              <td className="px-3 py-2 font-semibold tabular-nums">{r.rank}</td>
              <td className="px-3 py-2">
                {r.team_name}
                {r.any_revoked ? (
                  <span className="ml-2 rounded bg-destructive/10 px-1 text-destructive text-xs">
                    Speed revoked
                  </span>
                ) : null}
              </td>
              {[r.cp1, r.cp2, r.cp3].map((v, k) => (
                <td key={k} className="px-3 py-2 text-right tabular-nums">
                  {v === null ? (
                    <span className="text-muted-foreground">pending</span>
                  ) : (
                    formatScore(v)
                  )}
                </td>
              ))}
              <td className="whitespace-nowrap px-3 py-2 text-right">
                <Speed points={r.speed_cp1} place={r.place_cp1} /> ·{' '}
                <Speed points={r.speed_cp2} place={r.place_cp2} /> ·{' '}
                <Speed points={r.speed_cp3} place={r.place_cp3} />
              </td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                {formatScore(r.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-3 py-2 text-muted-foreground text-xs">
        The amber line marks the Top 5 – Advancing. “Pending” means the judge
        has not scored yet.
      </p>
    </div>
  );
}

export function DisplayLinkPanel({ url }: { url: string | null }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm">
      <p className="text-sm">
        Open this link on the hallway screen. It needs no sign-in, so keep it
        private; make a new one if it leaks.
      </p>
      {url ? (
        <div className="flex flex-wrap items-center gap-2">
          <code className="min-w-0 break-all rounded bg-secondary px-2 py-1 text-xs">
            {url}
          </code>
          <CopyButton value={url} label="Copy link" />
        </div>
      ) : null}
      <ActionForm
        action={rotateDisplayAction}
        submitLabel="Make a new link"
        variant="outline"
        size="sm"
        reason={{
          title: 'Make a new display link?',
          body: 'The current link stops working at once.',
          confirmLabel: 'Make new link',
        }}
      />
    </div>
  );
}

interface MyRow {
  checkpoint_key: string;
  submitted: boolean;
  judge_score: number | null;
  speed_points: number;
  speed_place: number | null;
  speed_revoked: boolean;
  total: number;
  rank: number;
  ranked_teams: number;
}

/** R7.board.own-scores: the team's own scores only (D20). */
export function MyScores({ rows }: { rows: MyRow[] }) {
  const first = rows[0];
  if (!first)
    return (
      <p className="text-muted-foreground text-sm">
        Scores appear here on Hackathon Day.
      </p>
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-xl border bg-card p-5 shadow-sm">
        <span
          className="font-bold text-3xl tabular-nums"
          data-testid="my-total"
        >
          {formatScore(first.total)}
        </span>
        <span className="text-muted-foreground">
          Rank {first.rank} of {first.ranked_teams}
        </span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {rows.map((r) => (
          <li
            key={r.checkpoint_key}
            className="flex flex-col gap-1 rounded-xl border bg-card p-4 shadow-sm"
          >
            <span className="font-semibold">
              {r.checkpoint_key.toUpperCase()}
            </span>
            <span className="text-sm">
              Judge score:{' '}
              <span className="font-medium tabular-nums">
                {!r.submitted
                  ? '0.0 (not submitted)'
                  : r.judge_score === null
                    ? 'not scored yet'
                    : formatScore(r.judge_score)}
              </span>
            </span>
            <span className="text-sm">
              Speed Points:{' '}
              <span className="font-medium tabular-nums">
                {r.speed_revoked
                  ? '0 (revoked)'
                  : r.speed_place && r.speed_place <= 5
                    ? `${r.speed_points} (${ordinal(r.speed_place)})`
                    : '0'}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface DisplayRow {
  rank: number;
  team_name: string;
  total: number;
  speed_cp1: number;
  speed_cp2: number;
  speed_cp3: number;
}

/** R7.board.display: full-screen ranking for the hallway; no personal data, no controls. */
export function DisplayBoard({ rows }: { rows: DisplayRow[] }) {
  const ranks = rows.map((r) => r.rank);
  return (
    <div className="min-h-dvh bg-[#0b1220] px-6 py-8 text-white">
      <h1 className="mb-6 font-extrabold text-4xl tracking-tight">
        NEO League · Hackathon Day
      </h1>
      <table className="w-full text-left text-2xl">
        <thead className="text-base text-white/60">
          <tr>
            <th className="py-2 pr-4 font-medium">#</th>
            <th className="py-2 pr-4 font-medium">Team</th>
            <th className="py-2 pr-4 text-right font-medium">Speed</th>
            <th className="py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={`${r.rank}-${r.team_name}`}
              className={
                lineAfter(ranks, i)
                  ? 'border-b-4 border-b-amber-400'
                  : 'border-white/10 border-b'
              }
            >
              <td className="py-3 pr-4 font-bold tabular-nums">{r.rank}</td>
              <td className="py-3 pr-4 font-semibold">{r.team_name}</td>
              <td className="py-3 pr-4 text-right text-white/80 tabular-nums">
                {r.speed_cp1} · {r.speed_cp2} · {r.speed_cp3}
              </td>
              <td className="py-3 text-right font-bold tabular-nums">
                {formatScore(r.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-amber-300 text-base">
        Above the amber line: Top 5 – Advancing
      </p>
    </div>
  );
}
