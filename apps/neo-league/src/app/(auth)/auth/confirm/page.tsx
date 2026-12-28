import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_COPY, AuthCard, ContinueLinkForm } from '@/modules/identity';
import { Notice } from '@/shared/ui';

export const metadata: Metadata = { title: 'Continue' };
export const dynamic = 'force-dynamic';

const LINKS = {
  email: {
    title: 'Confirm your email',
    description:
      'Press Continue to confirm your address and choose a password.',
  },
  recovery: {
    title: 'Reset your password',
    description: 'Press Continue to choose a new password.',
  },
} as const;

/**
 * Where an emailed link lands (R1.auth.email-sign-up, R1.auth.password-reset).
 * Opening it changes nothing; only "Continue" uses the one-time link.
 */
export default async function ConfirmLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const { token_hash: tokenHash, type } = await searchParams;
  const link =
    type === 'email' || type === 'recovery' ? LINKS[type] : undefined;
  return (
    <main className="nl-platform mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center px-4 py-12">
      <AuthCard
        title={link?.title ?? 'Link not valid'}
        description={tokenHash ? link?.description : undefined}
      >
        {link && tokenHash && type ? (
          <ContinueLinkForm tokenHash={tokenHash} type={type} />
        ) : (
          <div className="flex flex-col gap-4">
            <Notice tone="danger" role="alert">
              {AUTH_COPY.linkInvalid}
            </Notice>
            <Link href="/sign-in" className="text-sm underline">
              Back to sign in
            </Link>
          </div>
        )}
      </AuthCard>
    </main>
  );
}
