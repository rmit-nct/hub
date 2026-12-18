import type React from 'react';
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
        isStaff={viewer.roles.length > 0}
      />
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}
