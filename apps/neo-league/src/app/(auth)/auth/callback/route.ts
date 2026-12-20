import { type NextRequest, NextResponse } from 'next/server';
import { exchangeAuthCode } from '@/modules/identity';

export async function GET(request: NextRequest) {
  const ok = await exchangeAuthCode(request.nextUrl.searchParams.get('code'));
  return NextResponse.redirect(
    new URL(ok ? '/team' : '/sign-in?error=1', request.url)
  );
}
