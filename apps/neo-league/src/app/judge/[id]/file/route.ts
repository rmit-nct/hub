import { type NextRequest, NextResponse } from 'next/server';
import { getJudgeFileUrl } from '@/modules/judging';

/** R5.judge.viewer: a 5-minute signed link, only for the assigned judge. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const which =
    request.nextUrl.searchParams.get('which') === 'flow' ? 'flow' : 'file';
  const url = await getJudgeFileUrl((await params).id, which);
  if (!url) return new NextResponse('Not found', { status: 404 });
  return NextResponse.redirect(url);
}
