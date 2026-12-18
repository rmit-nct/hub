import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  getSettings,
  homePath,
  ProfileForm,
  requireViewer,
} from '@/modules/identity';
import { formatEventTime, isBefore } from '@/shared/clock';

export const metadata: Metadata = { title: 'Your profile' };

export default async function ProfilePage() {
  const viewer = await requireViewer();
  if (viewer.roles.length > 0) redirect(homePath(viewer));
  const settings = await getSettings();
  const p = viewer.profile;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="font-bold text-2xl">
        {p ? 'Your profile' : 'Complete your profile'}
      </h1>
      {isBefore(settings.registration_opens_at) ? (
        <p
          className="rounded-md border p-4"
          role="status"
          data-testid="not-open"
        >
          Registration opens on{' '}
          <strong>{formatEventTime(settings.registration_opens_at)}</strong>.
          Come back then to complete your profile and form a team.
        </p>
      ) : !isBefore(settings.registration_closes_at) ? (
        <p className="rounded-md border p-4" role="status">
          Profiles are locked since registration closed. Contact the organisers
          to change something.
        </p>
      ) : (
        <ProfileForm
          email={viewer.email}
          universities={settings.universities}
          initial={
            p
              ? {
                  fullName: p.full_name,
                  university: p.university,
                  universityIsOther: p.university_is_other,
                  studentId: p.student_id,
                  background: p.background,
                }
              : null
          }
        />
      )}
    </div>
  );
}
