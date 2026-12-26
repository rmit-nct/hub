import type { Metadata } from 'next';
import { StatusBanner } from '@/modules/event-control';
import { PlatformHeader, requireJudge } from '@/modules/identity';
import { getJudgeQueue, JudgeQueue, queueFilterFrom } from '@/modules/judging';
import { LiveRefresh, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Judge' };
export const dynamic = 'force-dynamic';

/** R5.judge.queue: updates live (R7.board.realtime), so closed checkpoints appear by themselves. */
export default async function JudgePage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const viewer = await requireJudge();
  const [rows, { show }] = await Promise.all([getJudgeQueue(), searchParams]);
  return (
    <>
      <PlatformHeader name={viewer.email} roles={viewer.roles} />
      <StatusBanner />
      <main className="nl-platform mx-auto max-w-3xl px-4 py-6">
        <div className="flex flex-col gap-6">
          <PageHeader
            title="Your submissions to score"
            description="Each checkpoint's submissions appear here when it closes. Tap a team to open its submission and score it."
            aside={<LiveRefresh topics={['queue']} />}
          />
          <JudgeQueue rows={rows} filter={queueFilterFrom(show)} />
        </div>
      </main>
    </>
  );
}
