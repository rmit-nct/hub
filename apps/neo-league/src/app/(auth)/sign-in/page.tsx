import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSettings, getViewer, SignInCard } from '@/modules/identity';
import { RegistrationCounter, registrationStatus } from '@/modules/teams';
import { formatEventTime, isBefore } from '@/shared/clock';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function SignInPage() {
  const viewer = await getViewer();
  if (viewer)
    redirect(
      viewer.roles.length > 0 ? '/admin' : viewer.profile ? '/team' : '/profile'
    );
  const [settings, status] = await Promise.all([
    getSettings(),
    registrationStatus(),
  ]);
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-6 px-4 py-12">
      <SignInCard
        opensAt={
          isBefore(settings.registration_opens_at)
            ? formatEventTime(settings.registration_opens_at)
            : null
        }
      />
      <RegistrationCounter status={status} />
    </main>
  );
}
