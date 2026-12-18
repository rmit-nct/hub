import type { Metadata } from 'next';
import { PlatformHeader, requireStaff } from '@/modules/identity';

export const metadata: Metadata = { title: 'Judge' };
export const dynamic = 'force-dynamic';

/** Judges have no registration access (RLS matrix); judging ships in Phase 3. */
export default async function JudgePage() {
  const viewer = await requireStaff();
  return (
    <>
      <PlatformHeader name={viewer.email} roles={viewer.roles} />
      <main className="nl-platform mx-auto max-w-5xl px-4 py-8">
        <h1 className="font-bold text-2xl">Judge access is active</h1>
        <p className="mt-3 text-sm" role="status">
          You are signed in as {viewer.roles.join(' and ')}. Judging pages open
          with Hackathon Day; you will see only the submissions assigned to you.
        </p>
      </main>
    </>
  );
}
