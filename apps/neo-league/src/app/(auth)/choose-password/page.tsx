import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AUTH_COPY,
  AuthCard,
  canResetPassword,
  getViewer,
  NewPasswordForm,
} from '@/modules/identity';
import { Notice } from '@/shared/ui';

export const metadata: Metadata = { title: 'Choose your password' };
export const dynamic = 'force-dynamic';

/** R1.auth.email-sign-up: reached after "Continue" on the confirmation link. */
export default async function ChoosePasswordPage() {
  const viewer = await getViewer();
  const allowed = viewer ? await canResetPassword() : false;
  return (
    <main className="nl-platform mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center px-4 py-12">
      <AuthCard
        title="Choose your password"
        description={
          allowed && viewer
            ? `Your email ${viewer.email} is confirmed. Choose the password you will sign in with.`
            : undefined
        }
      >
        {allowed ? (
          <NewPasswordForm first />
        ) : (
          <div className="flex flex-col gap-4">
            <Notice tone="danger" role="alert">
              {AUTH_COPY.linkInvalid}
            </Notice>
            <Link href="/forgot-password" className="text-sm underline">
              Ask for a new link
            </Link>
          </div>
        )}
      </AuthCard>
    </main>
  );
}
