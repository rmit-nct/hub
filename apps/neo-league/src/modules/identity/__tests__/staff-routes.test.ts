import { beforeEach, describe, expect, it, vi } from 'vitest';

const repo = vi.hoisted(() => ({ getViewer: vi.fn() }));
vi.mock('../infrastructure/repository', () => repo);
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

const { requireAdmin, requireCheckinStaff, requireJudge } = await import(
  '../application/queries'
);

const viewer = (roles: string[]) => ({
  userId: 'u',
  email: 'desk@gmail.com',
  profile: null,
  roles,
});
const outcome = (p: Promise<unknown>) =>
  p.then(
    () => 'allowed',
    (e: Error) => e.message
  );

describe('staff routes', () => {
  beforeEach(() => repo.getViewer.mockReset());

  it('[R3.checkin.staff-role] check-in staff open the scanner and are sent back from the Admin Console and judge pages', async () => {
    repo.getViewer.mockResolvedValue(viewer(['checkin']));
    expect(await outcome(requireCheckinStaff())).toBe('allowed');
    expect(await outcome(requireAdmin())).toBe('NEXT_REDIRECT /checkin');
    expect(await outcome(requireJudge())).toBe('NEXT_REDIRECT /checkin');
  });

  it('[R3.checkin.staff-role] admins may scan too; judges and participants may not', async () => {
    repo.getViewer.mockResolvedValue(viewer(['admin']));
    expect(await outcome(requireCheckinStaff())).toBe('allowed');
    repo.getViewer.mockResolvedValue(viewer(['judge']));
    expect(await outcome(requireCheckinStaff())).toBe('NEXT_REDIRECT /judge');
    repo.getViewer.mockResolvedValue({ ...viewer([]), profile: {} });
    expect(await outcome(requireCheckinStaff())).toBe('NEXT_REDIRECT /team');
  });
});
