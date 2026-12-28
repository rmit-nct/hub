import { NextResponse } from 'next/server';
import { exportCsv, getSnapshots } from '@/modules/exports';
import { fileStampOf } from '@/shared/clock';

/** R8.export.snapshots: one file of a saved snapshot, admins only. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; kind: string }> }
) {
  const { id, kind } = await params;
  // Named with the checkpoint and the time the snapshot was taken.
  const snapshot = (await getSnapshots()).find((s) => s.id === Number(id));
  if (!snapshot) return new NextResponse('Not found', { status: 404 });
  const stamp = `${snapshot.label}-${fileStampOf(snapshot.taken_at)}`;
  const file = await exportCsv(kind, stamp, snapshot.id);
  if (!file) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(file.body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${file.name}"`,
      'cache-control': 'no-store',
    },
  });
}
