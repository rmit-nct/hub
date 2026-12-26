import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { Countdown, FinalLockButton } from '@/modules/event-control';
import { formatScore, ordinal } from '@/modules/scoring';
import { formatEventClock } from '@/shared/clock';
import { ActionForm, CopyButton, Notice, TimeInput } from '@/shared/ui';
import {
  changeTimesAction,
  revealNextAction,
  rotateDisplayAction,
} from '../application/actions';
import type {
  BoardRow,
  DisplayRow,
  EventStatus,
  FeedLine,
} from '../application/queries';
import {
  type BoardState,
  boardPhase,
  lineAfter,
  movementLabel,
} from '../domain';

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

function Movement({
  moved,
  isNew,
  light = false,
}: {
  moved: number;
  isNew: boolean;
  light?: boolean;
}) {
  const label = movementLabel(moved, isNew);
  if (!label) return null;
  const tone = isNew
    ? light
      ? 'text-sky-300'
      : 'text-primary'
    : moved > 0
      ? light
        ? 'text-emerald-300'
        : 'text-[var(--nl-success)]'
      : light
        ? 'text-rose-300'
        : 'text-destructive';
  return (
    <span
      data-testid="movement"
      className={`ml-2 font-semibold text-xs tabular-nums ${tone}`}
    >
      {label}
    </span>
  );
}

function Feed({
  lines,
  light = false,
}: {
  lines: FeedLine[];
  light?: boolean;
}) {
  if (lines.length === 0) return null;
  return (
    <ol
      aria-label="Latest events"
      data-testid="feed"
      className={
        light
          ? 'flex flex-col gap-1 text-white/80'
          : 'flex flex-col gap-1 text-sm'
      }
    >
      {lines.map((l) => (
        <li key={`${l.at}-${l.line}`} className="flex gap-3">
          <span
            className={
              light
                ? 'text-white/50 tabular-nums'
                : 'text-muted-foreground tabular-nums'
            }
          >
            {formatEventClock(l.at)}
          </span>
          <span>{l.line}</span>
        </li>
      ))}
    </ol>
  );
}

/** R7.board.admin + movement: every ranked team, live. */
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
              <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums">
                {r.rank}
                <Movement moved={r.moved ?? 0} isNew={r.is_new ?? false} />
              </td>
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
        has not scored yet. Arrows show rank changes in the last minute.
      </p>
    </div>
  );
}

const PHASE_TEXT = {
  live: 'Live: the hallway display shows this board.',
  frozen:
    'Live (display frozen): the hallway display shows the ranking at the freeze time; teams see no scores until the Reveal.',
  revealing: 'Reveal in progress.',
  final: 'Reveal finished: everyone sees the final ranking.',
} as const;

/** R7.board.change-times: both times before the Freeze, then only the Reveal. */
function ChangeTimes({ state }: { state: BoardState }) {
  return (
    <details className="rounded-lg border px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium">Change times</summary>
      <ActionForm
        action={changeTimesAction}
        submitLabel="Save times"
        size="sm"
        className="mt-3 flex flex-col gap-3"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {state.frozen ? (
            <p className="text-muted-foreground">
              The board is frozen, so only the Reveal time can change.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="freeze-at">Freeze (Vietnam time)</Label>
              <TimeInput
                id="freeze-at"
                name="freezeAt"
                value={state.freeze_at}
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reveal-at">Reveal (Vietnam time)</Label>
            <TimeInput id="reveal-at" name="revealAt" value={state.reveal_at} />
          </div>
        </div>
        <p className="text-muted-foreground">
          The Reveal time only drives the countdown: you still start the Reveal
          by hand.
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="times-reason">Reason (audit log)</Label>
          <Input id="times-reason" name="reason" required />
        </div>
      </ActionForm>
    </details>
  );
}

/** R7.board.freeze/reveal, R8.control.final-lock: the end-of-day controls and the feed. */
export function BoardControls({
  state,
  feed,
}: {
  state: BoardState;
  feed: FeedLine[];
}) {
  const phase = boardPhase(state);
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_20rem]">
      <section
        className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm"
        data-testid="board-controls"
      >
        <p className="font-medium">{PHASE_TEXT[phase]}</p>
        <p className="text-muted-foreground text-sm">
          Freeze {formatEventClock(state.freeze_at)} · Reveal{' '}
          {formatEventClock(state.reveal_at)} ·{' '}
          {state.locked ? 'Results locked' : 'Results not locked yet'}
        </p>
        {!state.locked ? (
          <FinalLockButton />
        ) : !state.reveal_finished ? (
          <ActionForm
            action={revealNextAction}
            submitLabel={state.reveal_started ? 'Next' : 'Start the Reveal'}
          >
            <input type="hidden" name="fromStep" value={state.reveal_step} />
            <p className="text-sm">
              Step {state.reveal_step} of {state.reveal_steps}: one team per
              step from last place; teams tied at 5th wait for the last step,
              which shows the Top 5.
            </p>
          </ActionForm>
        ) : null}
        {state.reveal_started ? null : <ChangeTimes state={state} />}
      </section>
      <section className="flex flex-col gap-2 rounded-xl border bg-card p-5 shadow-sm">
        <h3 className="font-semibold text-sm">Latest events</h3>
        <Feed lines={feed} />
      </section>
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

/** R7.board.own-scores (D20), hidden from the Freeze until the Reveal has finished (D27). */
export function MyScores({
  rows,
  hidden,
  revealAt,
}: {
  rows: MyRow[];
  hidden: boolean;
  revealAt: string | null;
}) {
  if (hidden) {
    return (
      <Notice title="Scores are hidden until the Reveal" role="status">
        The leaderboard is frozen. Every team sees its scores and rank again
        after the Reveal{revealAt ? ` (${formatEventClock(revealAt)})` : ''}.
      </Notice>
    );
  }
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

/**
 * R7.board.display (+ freeze, reveal, movement, feed, countdown): the
 * hallway screen; no personal data, no controls.
 */
export function DisplayBoard({
  rows,
  feed,
  state,
}: {
  rows: DisplayRow[];
  feed: FeedLine[];
  state: BoardState & { event: EventStatus };
}) {
  const phase = boardPhase(state);
  const ranks = rows.map((r) => r.rank ?? 0);
  const { open, next, day_active } = state.event;
  return (
    <div className="min-h-dvh bg-[#0b1220] px-6 py-8 text-white">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-extrabold text-4xl tracking-tight">
          NEO League · Hackathon Day
        </h1>
        <div className="text-right text-lg" data-testid="display-countdown">
          {day_active && open ? (
            <>
              {open.key.toUpperCase()} closes in{' '}
              <Countdown
                targetIso={open.closes_at}
                serverNowIso={state.server_now}
              />
            </>
          ) : day_active && next ? (
            <>
              {next.key.toUpperCase()} opens in{' '}
              <Countdown
                targetIso={next.opens_at}
                serverNowIso={state.server_now}
              />
            </>
          ) : day_active && !state.reveal_started ? (
            <>
              Reveal in{' '}
              <Countdown
                targetIso={state.reveal_at}
                serverNowIso={state.server_now}
              />
            </>
          ) : null}
        </div>
      </div>
      {phase === 'frozen' ? (
        <p
          data-testid="frozen-banner"
          className="mb-4 rounded-lg bg-amber-400 px-4 py-2 font-bold text-[#0b1220] text-xl"
        >
          Leaderboard frozen · the final ranking is revealed at{' '}
          {formatEventClock(state.reveal_at)}
        </p>
      ) : phase === 'revealing' ? (
        <p className="mb-4 rounded-lg bg-sky-400 px-4 py-2 font-bold text-[#0b1220] text-xl">
          The Reveal
        </p>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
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
                key={`${r.rank}-${r.team_name ?? i}`}
                className={
                  lineAfter(ranks, i)
                    ? 'border-b-4 border-b-amber-400'
                    : 'border-white/10 border-b'
                }
              >
                <td className="py-3 pr-4 font-bold tabular-nums">
                  {r.rank}
                  <Movement
                    moved={r.moved ?? 0}
                    isNew={r.is_new ?? false}
                    light
                  />
                </td>
                <td className="py-3 pr-4 font-semibold">
                  {r.hidden ? (
                    <span className="text-white/30">? ? ?</span>
                  ) : (
                    r.team_name
                  )}
                </td>
                <td className="py-3 pr-4 text-right text-white/80 tabular-nums">
                  {r.hidden
                    ? ''
                    : `${r.speed_cp1} · ${r.speed_cp2} · ${r.speed_cp3}`}
                </td>
                <td className="py-3 text-right font-bold tabular-nums">
                  {r.hidden ? '' : formatScore(r.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <aside className="flex flex-col gap-3">
          <h2 className="font-semibold text-white/60">Latest</h2>
          <Feed lines={feed} light />
        </aside>
      </div>
      <p className="mt-4 text-amber-300 text-base">
        Above the amber line: Top 5 – Advancing
      </p>
    </div>
  );
}
