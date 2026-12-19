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

export const metadata: Metadata = { title: 'Set a new password' };
export const dynamic = 'force-dynamic';

/** Reached from the emailed reset link, which signs the person in. */
export default async function ResetPasswordPage() {
  const viewer = await getViewer();
  const allowed = viewer ? await canResetPassword() : false;
  return (
    <main className="nl-platform mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center px-4 py-12">
      <AuthCard
        title="Set a new password"
        description={allowed && viewer ? `For ${viewer.email}` : undefined}
      >
        {allowed ? (
          <NewPasswordForm />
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
