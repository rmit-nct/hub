import type { NextConfig } from 'next';

/**
 * Sent with every page: only this site may show its pages in a frame (nobody
 * can trick an admin into pressing a hidden button), browsers never guess a
 * file's type, and links to other sites carry no path, so an invite code or
 * the display token never leaks.
 */
export const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: SECURITY_HEADERS }],
};

export default nextConfig;
