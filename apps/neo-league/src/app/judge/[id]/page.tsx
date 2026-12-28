import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PlatformHeader, requireJudge } from '@/modules/identity';
import { getJudgeSubmission, SubmissionView } from '@/modules/judging';

export const metadata: Metadata = { title: 'Score submission' };
export const dynamic = 'force-dynamic';

export default async function JudgeSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const viewer = await requireJudge();
  const data = await getJudgeSubmission((await params).id);
  if (!data) notFound();
  return (
    <>
      <PlatformHeader name={viewer.email} roles={viewer.roles} />
      <main className="nl-platform mx-auto max-w-3xl px-4 py-6">
        <div className="flex flex-col gap-4">
          <Link
            href="/judge"
            className="text-muted-foreground text-sm underline"
          >
            ← Back to your list
          </Link>
          <SubmissionView
            submission={data.submission}
            criteria={data.criteria}
            maxScore={data.criteria.reduce((s, c) => s + c.max_points, 0)}
          />
        </div>
      </main>
    </>
  );
}
