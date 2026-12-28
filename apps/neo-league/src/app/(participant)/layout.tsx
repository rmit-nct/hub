import type React from 'react';
import { StatusBanner } from '@/modules/event-control';
import { PlatformHeader, requireViewer } from '@/modules/identity';

export const dynamic = 'force-dynamic';

export default async function ParticipantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await requireViewer();
  return (
    <>
      <PlatformHeader
        name={viewer.profile?.full_name ?? viewer.email}
        roles={viewer.roles}
      />
      <StatusBanner />
      <main className="nl-platform mx-auto max-w-5xl px-4 py-8">
        {children}
      </main>
    </>
  );
}
