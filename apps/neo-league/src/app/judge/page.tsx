import type { Metadata } from 'next';
import { StatusBanner } from '@/modules/event-control';
import { PlatformHeader, requireJudge } from '@/modules/identity';
import { Notice, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Judge' };
export const dynamic = 'force-dynamic';

/** Judges have no registration access (RLS matrix); judging ships in Phase 3. */
export default async function JudgePage() {
  const viewer = await requireJudge();
  return (
    <>
      <PlatformHeader name={viewer.email} roles={viewer.roles} />
      <StatusBanner />
      <main className="nl-platform mx-auto max-w-5xl px-4 py-8">
        <div className="flex flex-col gap-6">
          <PageHeader title="Judge access is active" />
          <Notice role="status">
            You are signed in as {viewer.roles.join(' and ')}. Judging pages
            open with Hackathon Day; you will see only the submissions assigned
            to you.
          </Notice>
        </div>
      </main>
    </>
  );
}
