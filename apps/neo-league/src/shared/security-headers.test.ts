import { expect, it } from 'vitest';
import nextConfig from '../../next.config';

it('[R1.auth.safe-pages] every page refuses to be framed by another site and leaks no path', async () => {
  const [rule] = (await nextConfig.headers?.()) ?? [];
  expect(rule?.source).toBe('/:path*');
  const sent = Object.fromEntries(
    (rule?.headers ?? []).map((h) => [h.key, h.value])
  );
  expect(sent).toEqual({
    'X-Frame-Options': 'SAMEORIGIN',
    'Content-Security-Policy': "frame-ancestors 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
});
