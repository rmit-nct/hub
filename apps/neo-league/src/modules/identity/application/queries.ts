import { redirect } from 'next/navigation';
import {
  type EventSettings,
  getSettings,
  getViewer,
  listAuditLog,
  listProfiles,
  listStaffInvites,
  type Viewer,
} from '../infrastructure/repository';

export type { EventSettings, Viewer };
export { getSettings, getViewer };

/** Signed-in visitor or redirect to sign-in. */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect('/sign-in');
  return viewer;
}

/**
 * Participant pages (R1.profile.required-before-anything): no profile →
 * profile completion; staff → admin console.
 */
export async function requireParticipant(): Promise<
  Viewer & { profile: NonNullable<Viewer['profile']> }
> {
  const viewer = await requireViewer();
  if (viewer.roles.length > 0) redirect('/admin');
  if (!viewer.profile) redirect('/profile');
  return viewer as Viewer & { profile: NonNullable<Viewer['profile']> };
}

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.roles.includes('admin')) redirect('/team');
  return viewer;
}

export async function getAdminIdentityData() {
  await requireAdmin();
  const [invites, profiles, audit] = await Promise.all([
    listStaffInvites(),
    listProfiles(),
    listAuditLog(),
  ]);
  return { invites, profiles, audit };
}
