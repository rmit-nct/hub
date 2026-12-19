import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  getSettings,
  getViewer,
  homePath,
  SignInCard,
} from '@/modules/identity';
import { RegistrationCounter, registrationStatus } from '@/modules/teams';
import { formatEventTime, isBefore } from '@/shared/clock';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const viewer = await getViewer();
  if (viewer) redirect(homePath(viewer));
  const [settings, status] = await Promise.all([
    getSettings(),
    registrationStatus(),
  ]);
  return (
    <main className="nl-platform mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center gap-5 px-4 py-12">
      <SignInCard
        linkError={error === 'link'}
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
