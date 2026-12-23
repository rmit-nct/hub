import { formatEventClock } from '@/shared/clock';
import { Notice } from '@/shared/ui';
import type { Criterion } from '../domain';
import { PdfViewer } from './pdf-viewer';
import { ScoreForm } from './score-form';

interface Submission {
  submission_id: string;
  checkpoint_key: string;
  checkpoint_title: string;
  team_name: string;
  submitted_at: string;
  file_pages: number | null;
  has_file: boolean;
  has_flow: boolean;
  demo_url: string | null;
  url_check: unknown;
  ai_tools: string | null;
  description: string | null;
  points: unknown;
  total: number | null;
  not_genuine: boolean;
  not_genuine_note: string | null;
  judging_closed: boolean;
  scored_by_other: boolean;
}

/**
 * R5.judge.viewer + R5.judge.score: the team's last submission (PDF in the
 * page, CP3 description, demo link, check result, AI tools) above the
 * scoring form.
 */
export function SubmissionView({
  submission: s,
  criteria,
  maxScore,
}: {
  submission: Submission;
  criteria: Criterion[];
  maxScore: number;
}) {
  const check = (s.url_check ?? null) as {
    reachable?: boolean;
    reason?: string | null;
  } | null;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-muted-foreground text-sm">
          {s.checkpoint_key.toUpperCase()} · {s.checkpoint_title}
        </p>
        <h1 className="font-bold text-2xl tracking-tight">{s.team_name}</h1>
        <p className="text-muted-foreground text-sm tabular-nums">
          Last submission at {formatEventClock(s.submitted_at)}
        </p>
      </div>
      {s.has_file ? (
        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-semibold">PDF ({s.file_pages} pages)</h2>
            <a
              className="text-sm underline"
              href={`/judge/${s.submission_id}/file?which=file`}
              target="_blank"
              rel="noopener"
            >
              Open full screen
            </a>
          </div>
          <PdfViewer
            url={`/judge/${s.submission_id}/file?which=file`}
            title={`${s.team_name} PDF`}
          />
        </section>
      ) : null}
      {s.checkpoint_key === 'cp3' ? (
        <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm">
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold">Demo</h2>
            {s.demo_url ? (
              <a
                href={s.demo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all font-medium text-primary underline"
              >
                {s.demo_url}
              </a>
            ) : null}
            <span
              className={
                check?.reachable
                  ? 'text-[var(--nl-success)] text-sm'
                  : 'text-[var(--nl-warn)] text-sm'
              }
            >
              {check?.reachable
                ? 'The link answered when submitted.'
                : `The link did not answer when submitted (${check?.reason ?? 'unknown'}).`}
            </span>
          </div>
          <div>
            <h3 className="font-medium text-sm">AI tools</h3>
            <p className="text-sm">{s.ai_tools}</p>
          </div>
          <div>
            <h3 className="font-medium text-sm">How to use the website</h3>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">
              {s.description}
            </p>
          </div>
          {s.has_flow ? (
            <div className="flex flex-col gap-2">
              <h3 className="font-medium text-sm">Website flow</h3>
              <PdfViewer
                url={`/judge/${s.submission_id}/file?which=flow`}
                title={`${s.team_name} website flow`}
              />
            </div>
          ) : null}
        </section>
      ) : null}
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
        <h2 className="font-semibold text-lg">Score</h2>
        {s.scored_by_other ? (
          <Notice role="status">
            Scored by the previous judge. This score stays; only an admin can
            change it.
          </Notice>
        ) : s.judging_closed ? (
          <Notice role="status">
            Judging for this checkpoint is closed; the score can no longer
            change.
          </Notice>
        ) : null}
        {s.scored_by_other ? null : (
          <ScoreForm
            submissionId={s.submission_id}
            criteria={criteria}
            initial={(s.points ?? null) as Record<string, number> | null}
            initialFlag={s.not_genuine}
            initialNote={s.not_genuine_note ?? ''}
            maxScore={maxScore}
            closed={s.judging_closed}
          />
        )}
      </section>
    </div>
  );
}
