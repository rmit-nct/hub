import type { NextRequest } from 'next/server';
import { refreshSession } from '@/shared/db';

export function proxy(request: NextRequest) {
  return refreshSession(request);
}

export const config = {
  // Platform routes only; the marketing pages stay static.
  matcher: [
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password',
    '/choose-password',
    '/auth/:path*',
    '/profile',
    '/team/:path*',
    '/join/:path*',
    '/finder',
    '/match',
    '/admin/:path*',
    '/judge/:path*',
    '/checkin',
    '/submissions',
    '/scores',
    '/files/:path*',
  ],
};
