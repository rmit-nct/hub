import type { Metadata } from 'next';
import { ExportsPanel, getSnapshots } from '@/modules/exports';
import { PageHeader } from '@/shared/ui';

export const metadata: Metadata = { title: 'Exports' };

/** R8.export.csv + R8.export.snapshots */
export default async function ExportsPage() {
  const snapshots = await getSnapshots();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Exports"
        description="CSV files for the organisers. Every download is kept in the audit log."
      />
      <ExportsPanel snapshots={snapshots} />
    </div>
  );
}
