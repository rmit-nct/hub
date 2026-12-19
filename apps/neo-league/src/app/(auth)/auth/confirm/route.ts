import { type NextRequest, NextResponse } from 'next/server';
import { confirmEmailLink } from '@/modules/identity';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const destination = await confirmEmailLink(
    params.get('token_hash'),
    params.get('type')
  );
  return NextResponse.redirect(
    new URL(destination ?? '/sign-in?error=link', request.url)
  );
}
