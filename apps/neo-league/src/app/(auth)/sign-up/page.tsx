import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthCard, getViewer, homePath, SignUpForm } from '@/modules/identity';

export const metadata: Metadata = { title: 'Create an account' };
export const dynamic = 'force-dynamic';

export default async function SignUpPage() {
  const viewer = await getViewer();
  if (viewer) redirect(homePath(viewer));
  return (
    <main className="nl-platform mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center px-4 py-12">
      <AuthCard
        title="Create an account"
        description="Any email address works, including your RMIT one. We send a link to confirm it."
      >
        <SignUpForm />
      </AuthCard>
    </main>
  );
}
