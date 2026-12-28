import type { Metadata } from 'next';
import {
  CheckinCounts,
  CodeEntryForm,
  getCheckinCounts,
  lookupCheckin,
  normaliseCheckinCode,
  ScanResult,
} from '@/modules/attendance';
import { StatusBanner } from '@/modules/event-control';
import { PlatformHeader, requireCheckinStaff } from '@/modules/identity';
import { Notice, PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Check-in' };
export const dynamic = 'force-dynamic';

/**
 * R3.checkin.scan: staff scan a participant's QR with the phone camera (it
 * opens this page with ?code=…) or type the code.
 */
export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const viewer = await requireCheckinStaff();
  const code = (await searchParams).code?.trim() ?? '';
  const [counts, lookup] = await Promise.all([
    getCheckinCounts(),
    code ? lookupCheckin(code) : Promise.resolve(null),
  ]);
  return (
    <>
      <PlatformHeader name={viewer.email} roles={viewer.roles} />
      <StatusBanner />
      <main className="nl-platform mx-auto max-w-xl px-4 py-6">
        <div className="flex flex-col gap-5">
          <PageHeader
            title="Check-in"
            description="Scan a participant's QR code with the phone camera, or type their code."
          />
          {counts ? (
            <CheckinCounts
              teams={counts.teams_checked_in}
              people={counts.people_checked_in}
              registered={counts.registered_teams}
            />
          ) : null}
          <CodeEntryForm code={code} />
          {lookup && !lookup.ok ? (
            <Notice tone="danger" role="alert">
              {lookup.error.message}
            </Notice>
          ) : null}
          {lookup?.ok && lookup.data ? (
            <ScanResult
              code={normaliseCheckinCode(code)}
              person={lookup.data}
            />
          ) : null}
        </div>
      </main>
    </>
  );
}
