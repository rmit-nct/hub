import { NextResponse } from 'next/server';
import { exportCsv } from '@/modules/exports';
import { fileStamp } from '@/shared/clock';

/** R8.export.csv: admins only (the database checks the role and audits). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string }> }
) {
  const file = await exportCsv((await params).kind, fileStamp());
  if (!file) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(file.body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${file.name}"`,
      'cache-control': 'no-store',
    },
  });
}
