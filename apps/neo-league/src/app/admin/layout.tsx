import type React from 'react';
import { PlatformHeader, requireAdmin } from '@/modules/identity';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await requireAdmin();
  return (
    <>
      <PlatformHeader name={viewer.email} roles={viewer.roles} />
      <main className="nl-platform mx-auto max-w-5xl px-4 py-8">
        {children}
      </main>
    </>
  );
}
