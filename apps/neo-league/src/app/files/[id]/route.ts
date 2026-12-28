import { type NextRequest, NextResponse } from 'next/server';
import { fileLink } from '@/modules/submissions';

/**
 * R4.submit.files-private: redirects to a 5-minute signed link, only for
 * people allowed to see the submission (its team, admins; judges in 2c).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const which =
    request.nextUrl.searchParams.get('which') === 'flow' ? 'flow' : 'file';
  const url = await fileLink(id, which);
  if (!url) return new NextResponse('Not found', { status: 404 });
  return NextResponse.redirect(url);
}
