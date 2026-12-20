import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  AuthCard,
  ForgotPasswordForm,
  getViewer,
  homePath,
} from '@/modules/identity';

export const metadata: Metadata = { title: 'Forgot password' };
export const dynamic = 'force-dynamic';

export default async function ForgotPasswordPage() {
  const viewer = await getViewer();
  if (viewer) redirect(homePath(viewer));
  return (
    <main className="nl-platform mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center px-4 py-12">
      <AuthCard
        title="Forgot password"
        description="Enter the email of your NEO League account and we send you a link to choose a new password. If you sign in with Google, use Continue with Google instead."
      >
        <ForgotPasswordForm />
      </AuthCard>
    </main>
  );
}
