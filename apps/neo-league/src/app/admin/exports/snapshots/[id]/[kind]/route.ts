import { NextResponse } from 'next/server';
import { exportCsv } from '@/modules/exports';

/** R8.export.snapshots: one file of a saved snapshot, admins only. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; kind: string }> }
) {
  const { id, kind } = await params;
  const file = await exportCsv(kind, `snapshot-${Number(id)}`, Number(id));
  if (!file) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(file.body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${file.name}"`,
      'cache-control': 'no-store',
    },
  });
}
